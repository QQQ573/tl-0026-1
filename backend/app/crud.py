from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import List, Optional
from . import models, schemas
from .models import OrderStatus


def create_order(db: Session, order: schemas.OrderCreate) -> models.CakeOrder:
    balance = order.total_price - order.deposit
    db_order = models.CakeOrder(
        **order.model_dump(),
        balance=balance,
        status=OrderStatus.PENDING
    )
    db.add(db_order)
    db.commit()
    db.refresh(db_order)
    return db_order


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
        update_data["balance"] = total - deposit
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
