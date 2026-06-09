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
from .models import OrderStatus

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="私房烘焙坊蛋糕订单台账 API",
    description="私房烘焙坊情人节蛋糕订单管理系统 - 支持订单录入、状态流转、超时提醒、批量导出",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "name": "私房烘焙坊蛋糕订单台账 API",
        "version": "1.0.0",
        "docs": "/docs",
    }


@app.post("/orders/", response_model=schemas.OrderResponse, status_code=201)
def create_order(order: schemas.OrderCreate, db: Session = Depends(get_db)):
    return crud.create_order(db=db, order=order)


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
    db_order = crud.update_order_status(db, order_id=order_id, status=status_update.status)
    if db_order is None:
        raise HTTPException(status_code=404, detail="订单不存在")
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
        "取货日期", "取货时段", "贺卡赠言", "特殊备注", "订单状态"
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
    
    return {
        "today_orders": total_today,
        "to_decorate": to_decorate,
        "chilling": chilling,
        "ready_for_pickup": ready,
        "overdue_count": len(overdue_list),
    }
