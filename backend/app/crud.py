from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, timedelta, date
from typing import List, Optional, Tuple
from . import models, schemas
from .models import OrderStatus, TimeSlot, TIME_SLOT_LABELS, PaymentMethod

DEFAULT_MAX_ORDERS_PER_SLOT = 3


def _time_str_to_slot(time_str: str) -> Optional[TimeSlot]:
    if not time_str:
        return None
    t = time_str.lower()
    if "上午" in t or "09:" in t or "10:" in t or "11:" in t or "morning" in t:
        return TimeSlot.MORNING
    if "下午" in t or "14:" in t or "15:" in t or "16:" in t or "17:" in t or "afternoon" in t:
        return TimeSlot.AFTERNOON
    if "傍晚" in t or "晚间" in t or "晚上" in t or "18:" in t or "19:" in t or "20:" in t or "21:" in t or "evening" in t:
        return TimeSlot.EVENING
    return None


def create_order(db: Session, order: schemas.OrderCreate) -> models.CakeOrder:
    balance = order.total_price - order.deposit
    pickup_slot = _time_str_to_slot(order.pickup_time_slot)
    db_order = models.CakeOrder(
        **order.model_dump(),
        balance=balance,
        pickup_slot=pickup_slot,
        status=OrderStatus.PENDING
    )
    db.add(db_order)
    db.commit()
    db.refresh(db_order)
    return db_order


def check_capacity_and_create_order(
    db: Session, order: schemas.OrderCreate
) -> Tuple[Optional[models.CakeOrder], Optional[dict]]:
    pickup_slot = _time_str_to_slot(order.pickup_time_slot)
    if not pickup_slot:
        return create_order(db, order), None

    target_date = order.pickup_date.date()
    current = get_slot_order_count(db, target_date, pickup_slot)
    max_orders = get_slot_max_orders(db, target_date, pickup_slot)

    if current >= max_orders:
        full_slots = []
        available_slots = []
        for slot in [TimeSlot.MORNING, TimeSlot.AFTERNOON, TimeSlot.EVENING]:
            s_current = get_slot_order_count(db, target_date, slot)
            s_max = get_slot_max_orders(db, target_date, slot)
            slot_label = TIME_SLOT_LABELS.get(slot.value, slot.value)
            if s_current >= s_max:
                full_slots.append(slot_label)
            else:
                available_slots.append(f"{slot_label}（剩余 {s_max - s_current} 单）")
        
        conflict_info = {
            "detail": f"{target_date} {TIME_SLOT_LABELS.get(pickup_slot.value, pickup_slot.value)} 订单已满（{current}/{max_orders}）",
            "full_slots": full_slots,
            "available_slots": available_slots,
            "target_date": target_date.isoformat(),
        }
        return None, conflict_info

    return create_order(db, order), None


def get_order(db: Session, order_id: int) -> Optional[models.CakeOrder]:
    return db.query(models.CakeOrder).filter(models.CakeOrder.id == order_id).first()


def get_orders(
    db: Session,
    skip: int = 0,
    limit: int = 100,
    status: Optional[OrderStatus] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
) -> List[models.CakeOrder]:
    query = db.query(models.CakeOrder)
    if status:
        query = query.filter(models.CakeOrder.status == status)
    if date_from:
        query = query.filter(models.CakeOrder.pickup_date >= date_from)
    if date_to:
        query = query.filter(models.CakeOrder.pickup_date <= date_to)
    return query.order_by(models.CakeOrder.pickup_date.desc()).offset(skip).limit(limit).all()


def update_order_status(
    db: Session, order_id: int, status: OrderStatus
) -> Optional[models.CakeOrder]:
    db_order = get_order(db, order_id)
    if not db_order:
        return None
    db_order.status = status
    db_order.updated_at = datetime.utcnow()
    if status == OrderStatus.PICKED_UP:
        db_order.picked_up_at = datetime.utcnow()
    db.commit()
    db.refresh(db_order)
    return db_order


def update_order(
    db: Session, order_id: int, order_update: schemas.OrderUpdate
) -> Optional[models.CakeOrder]:
    db_order = get_order(db, order_id)
    if not db_order:
        return None
    update_data = order_update.model_dump(exclude_unset=True)
    if "total_price" in update_data or "deposit" in update_data:
        total = update_data.get("total_price", db_order.total_price)
        deposit = update_data.get("deposit", db_order.deposit)
        paid_sum = db.query(func.coalesce(func.sum(models.PaymentRecord.amount), 0)).filter(
            models.PaymentRecord.order_id == order_id
        ).scalar() or 0
        update_data["balance"] = total - deposit - paid_sum
    if "pickup_time_slot" in update_data:
        update_data["pickup_slot"] = _time_str_to_slot(update_data["pickup_time_slot"])
    for key, value in update_data.items():
        setattr(db_order, key, value)
    db_order.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(db_order)
    return db_order


def delete_order(db: Session, order_id: int) -> bool:
    db_order = get_order(db, order_id)
    if not db_order:
        return False
    db.delete(db_order)
    db.commit()
    return True


def get_overdue_orders(db: Session, overdue_hours: int = 2) -> List[dict]:
    now = datetime.utcnow()
    orders = db.query(models.CakeOrder).filter(
        models.CakeOrder.status.in_([OrderStatus.READY, OrderStatus.CHILLING]),
        models.CakeOrder.pickup_date < now - timedelta(hours=overdue_hours),
    ).all()
    result = []
    for order in orders:
        overdue_seconds = (now - order.pickup_date).total_seconds()
        result.append({
            "order": order,
            "overdue_hours": round(overdue_seconds / 3600, 2)
        })
    return result


def get_decoration_list_for_date(db: Session, target_date: datetime) -> List[models.CakeOrder]:
    start_of_day = target_date.replace(hour=0, minute=0, second=0, microsecond=0)
    end_of_day = target_date.replace(hour=23, minute=59, second=59, microsecond=999999)
    return db.query(models.CakeOrder).filter(
        models.CakeOrder.pickup_date >= start_of_day,
        models.CakeOrder.pickup_date <= end_of_day,
        models.CakeOrder.status != OrderStatus.CANCELLED,
    ).order_by(models.CakeOrder.pickup_date.asc()).all()


def get_orders_by_status_for_date(
    db: Session, status: OrderStatus, target_date: datetime
) -> List[models.CakeOrder]:
    start_of_day = target_date.replace(hour=0, minute=0, second=0, microsecond=0)
    end_of_day = target_date.replace(hour=23, minute=59, second=59, microsecond=999999)
    return db.query(models.CakeOrder).filter(
        models.CakeOrder.pickup_date >= start_of_day,
        models.CakeOrder.pickup_date <= end_of_day,
        models.CakeOrder.status == status,
    ).order_by(models.CakeOrder.pickup_date.asc()).all()


def get_slot_order_count(db: Session, target_date: date, slot: TimeSlot) -> int:
    start_of_day = datetime.combine(target_date, datetime.min.time())
    end_of_day = datetime.combine(target_date, datetime.max.time())
    return db.query(func.count(models.CakeOrder.id)).filter(
        models.CakeOrder.pickup_date >= start_of_day,
        models.CakeOrder.pickup_date <= end_of_day,
        models.CakeOrder.pickup_slot == slot,
        models.CakeOrder.status != OrderStatus.CANCELLED,
    ).scalar() or 0


def get_slot_max_orders(db: Session, target_date: date, slot: TimeSlot) -> int:
    capacity = db.query(models.DailyCapacity).filter(
        models.DailyCapacity.date == target_date,
        models.DailyCapacity.slot == slot,
    ).first()
    return capacity.max_orders if capacity else DEFAULT_MAX_ORDERS_PER_SLOT


def get_day_capacity(db: Session, target_date: date) -> dict:
    slots_info = []
    total_current = 0
    total_max = 0
    for slot in [TimeSlot.MORNING, TimeSlot.AFTERNOON, TimeSlot.EVENING]:
        current = get_slot_order_count(db, target_date, slot)
        max_orders = get_slot_max_orders(db, target_date, slot)
        saturation = current / max_orders if max_orders > 0 else 0
        slots_info.append({
            "slot": slot.value,
            "slot_label": TIME_SLOT_LABELS.get(slot.value, slot.value),
            "current": current,
            "max_orders": max_orders,
            "saturation": round(saturation, 4),
        })
        total_current += current
        total_max += max_orders
    return {
        "date": target_date.isoformat(),
        "slots": slots_info,
        "total_current": total_current,
        "total_max": total_max,
    }


def get_week_capacity(db: Session, start_date: Optional[date] = None) -> dict:
    if start_date is None:
        today = date.today()
        start_date = today - timedelta(days=today.weekday())
    
    days = []
    end_date = start_date + timedelta(days=6)
    for i in range(7):
        d = start_date + timedelta(days=i)
        days.append(get_day_capacity(db, d))
    
    return {
        "week_start": start_date.isoformat(),
        "week_end": end_date.isoformat(),
        "days": days,
    }


def create_decoration_template(
    db: Session, template: schemas.DecorationTemplateCreate
) -> models.DecorationTemplate:
    db_template = models.DecorationTemplate(**template.model_dump())
    db.add(db_template)
    db.commit()
    db.refresh(db_template)
    return db_template


def get_decoration_template(db: Session, template_id: int) -> Optional[models.DecorationTemplate]:
    return db.query(models.DecorationTemplate).filter(
        models.DecorationTemplate.id == template_id
    ).first()


def get_decoration_templates(
    db: Session, only_active: bool = True, skip: int = 0, limit: int = 50
) -> List[models.DecorationTemplate]:
    query = db.query(models.DecorationTemplate)
    if only_active:
        query = query.filter(models.DecorationTemplate.is_active == 1)
    return query.order_by(models.DecorationTemplate.sort_order.asc(),
                          models.DecorationTemplate.id.asc()).offset(skip).limit(limit).all()


def update_decoration_template(
    db: Session, template_id: int, template_update: schemas.DecorationTemplateUpdate
) -> Optional[models.DecorationTemplate]:
    db_template = get_decoration_template(db, template_id)
    if not db_template:
        return None
    update_data = template_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_template, key, value)
    db_template.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(db_template)
    return db_template


def delete_decoration_template(db: Session, template_id: int) -> bool:
    db_template = get_decoration_template(db, template_id)
    if not db_template:
        return False
    db.delete(db_template)
    db.commit()
    return True


def create_daily_capacity(
    db: Session, capacity: schemas.DailyCapacityCreate
) -> models.DailyCapacity:
    existing = db.query(models.DailyCapacity).filter(
        models.DailyCapacity.date == capacity.date,
        models.DailyCapacity.slot == capacity.slot,
    ).first()
    if existing:
        existing.max_orders = capacity.max_orders
        existing.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(existing)
        return existing
    db_capacity = models.DailyCapacity(**capacity.model_dump())
    db.add(db_capacity)
    db.commit()
    db.refresh(db_capacity)
    return db_capacity


def get_daily_capacities_for_date(
    db: Session, target_date: date
) -> List[models.DailyCapacity]:
    return db.query(models.DailyCapacity).filter(
        models.DailyCapacity.date == target_date
    ).all()


def update_daily_capacity(
    db: Session, capacity_id: int, capacity_update: schemas.DailyCapacityUpdate
) -> Optional[models.DailyCapacity]:
    db_capacity = db.query(models.DailyCapacity).filter(
        models.DailyCapacity.id == capacity_id
    ).first()
    if not db_capacity:
        return None
    update_data = capacity_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_capacity, key, value)
    db_capacity.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(db_capacity)
    return db_capacity


def upsert_daily_capacity(
    db: Session, target_date: date, slot: TimeSlot, max_orders: int
) -> models.DailyCapacity:
    existing = db.query(models.DailyCapacity).filter(
        models.DailyCapacity.date == target_date,
        models.DailyCapacity.slot == slot,
    ).first()
    if existing:
        existing.max_orders = max_orders
        existing.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(existing)
        return existing
    db_capacity = models.DailyCapacity(
        date=target_date, slot=slot, max_orders=max_orders
    )
    db.add(db_capacity)
    db.commit()
    db.refresh(db_capacity)
    return db_capacity


def recalc_balance(db: Session, order_id: int) -> float:
    db_order = get_order(db, order_id)
    if not db_order:
        return 0.0
    paid_sum = db.query(func.coalesce(func.sum(models.PaymentRecord.amount), 0)).filter(
        models.PaymentRecord.order_id == order_id
    ).scalar() or 0
    new_balance = db_order.total_price - db_order.deposit - paid_sum
    db_order.balance = new_balance
    db_order.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(db_order)
    return new_balance


def create_payment(
    db: Session, order_id: int, payment: schemas.PaymentCreate
) -> Tuple[Optional[models.PaymentRecord], Optional[str]]:
    db_order = get_order(db, order_id)
    if not db_order:
        return None, "订单不存在"
    if db_order.status == OrderStatus.CANCELLED:
        return None, "已取消订单禁止再记收款"
    current_balance = db_order.balance
    if payment.amount > current_balance + 0.01:
        return None, f"超额收款：本单可收上限 ¥{current_balance:.2f}，当前尝试收取 ¥{payment.amount:.2f}"
    db_payment = models.PaymentRecord(
        order_id=order_id,
        amount=payment.amount,
        method=payment.method,
        note=payment.note or "",
        paid_at=datetime.utcnow(),
    )
    db.add(db_payment)
    db.commit()
    db.refresh(db_payment)
    recalc_balance(db, order_id)
    return db_payment, None


def get_payments(db: Session, order_id: int) -> List[models.PaymentRecord]:
    return db.query(models.PaymentRecord).filter(
        models.PaymentRecord.order_id == order_id
    ).order_by(models.PaymentRecord.paid_at.asc()).all()


def get_payment_summary(db: Session) -> dict:
    unsettled_orders = db.query(models.CakeOrder).filter(
        models.CakeOrder.balance > 0,
        models.CakeOrder.status != OrderStatus.CANCELLED,
    ).all()
    pending_balance_orders = len(unsettled_orders)
    total_pending_balance = sum(o.balance for o in unsettled_orders)
    return {
        "pending_balance_orders": pending_balance_orders,
        "total_pending_balance": round(total_pending_balance, 2),
    }
