from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from datetime import datetime, date
from typing import List, Optional
import io
import csv

from .database import engine, get_db, Base
from . import models, schemas, crud
from .models import OrderStatus, TimeSlot, TIME_SLOT_LABELS, PaymentMethod, PAYMENT_METHOD_LABELS

Base.metadata.create_all(bind=engine)


def _migrate_database():
    from sqlalchemy import text, inspect
    inspector = inspect(engine)
    
    with engine.connect() as conn:
        if 'cake_orders' in inspector.get_table_names():
            columns = [col['name'] for col in inspector.get_columns('cake_orders')]
            
            if 'inscription_text' not in columns:
                conn.execute(text("ALTER TABLE cake_orders ADD COLUMN inscription_text VARCHAR(200) DEFAULT ''"))
            if 'inscription_color' not in columns:
                conn.execute(text("ALTER TABLE cake_orders ADD COLUMN inscription_color VARCHAR(20) DEFAULT ''"))
            if 'inscription_position' not in columns:
                conn.execute(text("ALTER TABLE cake_orders ADD COLUMN inscription_position VARCHAR(100) DEFAULT ''"))
            if 'pickup_slot' not in columns:
                conn.execute(text("ALTER TABLE cake_orders ADD COLUMN pickup_slot VARCHAR(20)"))
                conn.execute(text("CREATE INDEX ix_cake_orders_pickup_slot ON cake_orders(pickup_slot)"))
            
            conn.commit()


_migrate_database()

app = FastAPI(
    title="私房烘焙坊蛋糕订单台账 API",
    description="私房烘焙坊情人节蛋糕订单管理系统 - 支持订单录入、状态流转、超时提醒、裱字样板、产能管控、分期收款",
    version="3.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "name": "私房烘焙坊蛋糕订单台账 API",
        "version": "3.0.0",
        "docs": "/docs",
    }


@app.post("/orders/", response_model=schemas.OrderResponse, status_code=201)
def create_order(order: schemas.OrderCreate, db: Session = Depends(get_db)):
    db_order, conflict = crud.check_capacity_and_create_order(db=db, order=order)
    if conflict:
        raise HTTPException(status_code=409, detail=conflict)
    return db_order


@app.get("/orders/", response_model=List[schemas.OrderResponse])
def read_orders(
    skip: int = 0,
    limit: int = 100,
    status: Optional[OrderStatus] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    db: Session = Depends(get_db),
):
    orders = crud.get_orders(
        db, skip=skip, limit=limit, status=status,
        date_from=date_from, date_to=date_to
    )
    return orders


@app.get("/orders/{order_id}", response_model=schemas.OrderResponse)
def read_order(order_id: int, db: Session = Depends(get_db)):
    db_order = crud.get_order(db, order_id=order_id)
    if db_order is None:
        raise HTTPException(status_code=404, detail="订单不存在")
    return db_order


@app.patch("/orders/{order_id}", response_model=schemas.OrderResponse)
def update_order(
    order_id: int, order_update: schemas.OrderUpdate, db: Session = Depends(get_db)
):
    db_order = crud.update_order(db, order_id=order_id, order_update=order_update)
    if db_order is None:
        raise HTTPException(status_code=404, detail="订单不存在")
    return db_order


@app.patch("/orders/{order_id}/status", response_model=schemas.OrderResponse)
def update_order_status(
    order_id: int, status_update: schemas.OrderStatusUpdate, db: Session = Depends(get_db)
):
    db_order = crud.get_order(db, order_id=order_id)
    if db_order is None:
        raise HTTPException(status_code=404, detail="订单不存在")
    if status_update.status == OrderStatus.PICKED_UP and db_order.balance > 0:
        raise HTTPException(
            status_code=400,
            detail=f"尾款未结清，无法标记已取货。未结金额：¥{db_order.balance:.2f}"
        )
    db_order = crud.update_order_status(db, order_id=order_id, status=status_update.status)
    return db_order


@app.delete("/orders/{order_id}", status_code=204)
def delete_order(order_id: int, db: Session = Depends(get_db)):
    success = crud.delete_order(db, order_id=order_id)
    if not success:
        raise HTTPException(status_code=404, detail="订单不存在")
    return None


@app.get("/orders/overdue/list", response_model=List[schemas.OverdueOrderResponse])
def get_overdue_orders(overdue_hours: int = 2, db: Session = Depends(get_db)):
    overdue_list = crud.get_overdue_orders(db, overdue_hours=overdue_hours)
    result = []
    for item in overdue_list:
        order_dict = schemas.OrderResponse.model_validate(item["order"]).model_dump()
        order_dict["overdue_hours"] = item["overdue_hours"]
        result.append(order_dict)
    return result


@app.get("/orders/decoration/export")
def export_decoration_list(target_date: Optional[date] = None, db: Session = Depends(get_db)):
    if target_date is None:
        target_date = date.today()
    target_dt = datetime.combine(target_date, datetime.min.time())
    orders = crud.get_decoration_list_for_date(db, target_date=target_dt)
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "订单ID", "客户姓名", "联系电话", "蛋糕尺寸", "蛋糕口味", "蛋糕形状",
        "取货日期", "取货时段", "贺卡赠言", "特殊备注", "订单状态",
        "裱字正文", "裱字色号", "裱字位置"
    ])
    for order in orders:
        writer.writerow([
            order.id,
            order.customer_name,
            order.customer_phone,
            order.cake_size,
            order.cake_flavor,
            order.cake_shape,
            order.pickup_date.strftime("%Y-%m-%d"),
            order.pickup_time_slot,
            order.greeting_message,
            order.special_notes,
            order.status.value,
            order.inscription_text,
            order.inscription_color,
            order.inscription_position,
        ])
    
    output.seek(0)
    filename = f"decoration_list_{target_date.strftime('%Y%m%d')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@app.get("/stats/summary")
def get_stats_summary(db: Session = Depends(get_db)):
    today = datetime.utcnow().date()
    today_start = datetime.combine(today, datetime.min.time())
    today_end = datetime.combine(today, datetime.max.time())
    
    from sqlalchemy import func
    total_today = db.query(func.count(models.CakeOrder.id)).filter(
        models.CakeOrder.pickup_date >= today_start,
        models.CakeOrder.pickup_date <= today_end,
    ).scalar()
    
    to_decorate = db.query(func.count(models.CakeOrder.id)).filter(
        models.CakeOrder.status == OrderStatus.TO_DECORATE
    ).scalar()
    
    chilling = db.query(func.count(models.CakeOrder.id)).filter(
        models.CakeOrder.status == OrderStatus.CHILLING
    ).scalar()
    
    ready = db.query(func.count(models.CakeOrder.id)).filter(
        models.CakeOrder.status == OrderStatus.READY
    ).scalar()
    
    overdue_list = crud.get_overdue_orders(db, overdue_hours=2)
    
    payment_summary = crud.get_payment_summary(db)
    
    return {
        "today_orders": total_today,
        "to_decorate": to_decorate,
        "chilling": chilling,
        "ready_for_pickup": ready,
        "overdue_count": len(overdue_list),
        "pending_balance_orders": payment_summary["pending_balance_orders"],
        "total_pending_balance": payment_summary["total_pending_balance"],
    }


@app.get("/decoration-templates/", response_model=List[schemas.DecorationTemplateResponse])
def list_decoration_templates(
    only_active: bool = True,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    return crud.get_decoration_templates(db, only_active=only_active, skip=skip, limit=limit)


@app.get("/decoration-templates/{template_id}", response_model=schemas.DecorationTemplateResponse)
def get_decoration_template(template_id: int, db: Session = Depends(get_db)):
    template = crud.get_decoration_template(db, template_id=template_id)
    if template is None:
        raise HTTPException(status_code=404, detail="裱字样板不存在")
    return template


@app.post("/decoration-templates/", response_model=schemas.DecorationTemplateResponse, status_code=201)
def create_decoration_template(
    template: schemas.DecorationTemplateCreate, db: Session = Depends(get_db)
):
    templates = crud.get_decoration_templates(db, only_active=False, limit=100)
    if len(templates) >= 12:
        raise HTTPException(status_code=400, detail="裱字样板最多只能创建 12 条")
    return crud.create_decoration_template(db, template=template)


@app.patch("/decoration-templates/{template_id}", response_model=schemas.DecorationTemplateResponse)
def update_decoration_template(
    template_id: int,
    template_update: schemas.DecorationTemplateUpdate,
    db: Session = Depends(get_db),
):
    template = crud.update_decoration_template(db, template_id=template_id, template_update=template_update)
    if template is None:
        raise HTTPException(status_code=404, detail="裱字样板不存在")
    return template


@app.delete("/decoration-templates/{template_id}", status_code=204)
def delete_decoration_template(template_id: int, db: Session = Depends(get_db)):
    success = crud.delete_decoration_template(db, template_id=template_id)
    if not success:
        raise HTTPException(status_code=404, detail="裱字样板不存在")
    return None


@app.get("/capacity/day", response_model=schemas.DayCapacityResponse)
def get_day_capacity(target_date: Optional[date] = None, db: Session = Depends(get_db)):
    if target_date is None:
        target_date = date.today()
    return crud.get_day_capacity(db, target_date=target_date)


@app.get("/capacity/week", response_model=schemas.WeekCapacityResponse)
def get_week_capacity(start_date: Optional[date] = None, db: Session = Depends(get_db)):
    return crud.get_week_capacity(db, start_date=start_date)


@app.put("/capacity/day/slot", response_model=schemas.DailyCapacityResponse)
def set_slot_capacity(
    target_date: date,
    slot: TimeSlot,
    max_orders: int = Query(..., ge=0, le=50),
    db: Session = Depends(get_db),
):
    capacity = crud.upsert_daily_capacity(
        db, target_date=target_date, slot=slot, max_orders=max_orders
    )
    return capacity


@app.post("/capacity/batch", response_model=List[schemas.DailyCapacityResponse])
def batch_set_capacity(
    capacities: List[schemas.DailyCapacityCreate],
    db: Session = Depends(get_db),
):
    result = []
    for cap in capacities:
        result.append(crud.upsert_daily_capacity(
            db, target_date=cap.date, slot=cap.slot, max_orders=cap.max_orders
        ))
    return result


@app.get("/capacity/slots")
def get_slot_info():
    return {
        "slots": [
            {"key": slot.value, "label": TIME_SLOT_LABELS[slot.value]}
            for slot in [TimeSlot.MORNING, TimeSlot.AFTERNOON, TimeSlot.EVENING]
        ],
        "default_max_orders": crud.DEFAULT_MAX_ORDERS_PER_SLOT,
    }


@app.post("/orders/{order_id}/payments", response_model=schemas.PaymentResponse, status_code=201)
def add_payment(
    order_id: int, payment: schemas.PaymentCreate, db: Session = Depends(get_db)
):
    db_payment, error = crud.create_payment(db, order_id=order_id, payment=payment)
    if error:
        raise HTTPException(status_code=422, detail=error)
    return db_payment


@app.get("/orders/{order_id}/payments", response_model=List[schemas.PaymentResponse])
def list_payments(order_id: int, db: Session = Depends(get_db)):
    db_order = crud.get_order(db, order_id=order_id)
    if db_order is None:
        raise HTTPException(status_code=404, detail="订单不存在")
    return crud.get_payments(db, order_id=order_id)


@app.get("/stats/payment-summary", response_model=schemas.PaymentSummaryResponse)
def get_payment_summary(db: Session = Depends(get_db)):
    return crud.get_payment_summary(db)
