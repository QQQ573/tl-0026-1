from sqlalchemy import Column, Integer, String, Float, DateTime, Text, Enum, Date, UniqueConstraint, ForeignKey
from datetime import datetime
import enum
from .database import Base


class OrderStatus(str, enum.Enum):
    PENDING = "pending"
    TO_DECORATE = "to_decorate"
    DECORATING = "decorating"
    CHILLING = "chilling"
    READY = "ready"
    PICKED_UP = "picked_up"
    CANCELLED = "cancelled"


class TimeSlot(str, enum.Enum):
    MORNING = "morning"
    AFTERNOON = "afternoon"
    EVENING = "evening"


class PaymentMethod(str, enum.Enum):
    CASH = "cash"
    WECHAT = "wechat"
    ALIPAY = "alipay"


PAYMENT_METHOD_LABELS = {
    "cash": "现金",
    "wechat": "微信",
    "alipay": "支付宝",
}


TIME_SLOT_LABELS = {
    "morning": "早档",
    "afternoon": "午档",
    "evening": "晚档",
}


class CakeOrder(Base):
    __tablename__ = "cake_orders"

    id = Column(Integer, primary_key=True, index=True)
    customer_name = Column(String(100), nullable=False, index=True)
    customer_phone = Column(String(20), nullable=False)
    cake_size = Column(String(20), nullable=False)
    cake_flavor = Column(String(50), nullable=False)
    cake_shape = Column(String(30), default="round")
    pickup_date = Column(DateTime, nullable=False, index=True)
    pickup_time_slot = Column(String(30), nullable=False)
    pickup_slot = Column(Enum(TimeSlot), nullable=True, index=True)
    deposit = Column(Float, default=0.0)
    total_price = Column(Float, nullable=False)
    balance = Column(Float, default=0.0)
    greeting_message = Column(Text, default="")
    special_notes = Column(Text, default="")
    inscription_text = Column(String(200), default="")
    inscription_color = Column(String(20), default="")
    inscription_position = Column(String(100), default="")
    status = Column(Enum(OrderStatus), default=OrderStatus.PENDING, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    picked_up_at = Column(DateTime, nullable=True)


class DecorationTemplate(Base):
    __tablename__ = "decoration_templates"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), nullable=False, unique=True)
    inscription_text = Column(String(200), default="")
    inscription_color = Column(String(20), default="")
    inscription_position = Column(String(100), default="")
    description = Column(String(200), default="")
    is_active = Column(Integer, default=1)
    sort_order = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class DailyCapacity(Base):
    __tablename__ = "daily_capacity"
    __table_args__ = (UniqueConstraint('date', 'slot', name='uix_date_slot'),)

    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, nullable=False, index=True)
    slot = Column(Enum(TimeSlot), nullable=False)
    max_orders = Column(Integer, default=3)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class PaymentRecord(Base):
    __tablename__ = "payment_records"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("cake_orders.id"), nullable=False, index=True)
    amount = Column(Float, nullable=False)
    method = Column(Enum(PaymentMethod), nullable=False)
    note = Column(Text, default="")
    paid_at = Column(DateTime, default=datetime.utcnow)
