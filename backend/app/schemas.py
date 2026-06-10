from pydantic import BaseModel, Field
from datetime import datetime, date
from typing import Optional, List
from .models import OrderStatus, TimeSlot, PaymentMethod


class OrderBase(BaseModel):
    customer_name: str = Field(..., max_length=100)
    customer_phone: str = Field(..., max_length=20)
    cake_size: str = Field(..., max_length=20)
    cake_flavor: str = Field(..., max_length=50)
    cake_shape: Optional[str] = "round"
    pickup_date: datetime
    pickup_time_slot: str = Field(..., max_length=30)
    deposit: float = 0.0
    total_price: float
    greeting_message: Optional[str] = ""
    special_notes: Optional[str] = ""
    inscription_text: Optional[str] = ""
    inscription_color: Optional[str] = ""
    inscription_position: Optional[str] = ""


class OrderCreate(OrderBase):
    pass


class OrderUpdate(BaseModel):
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    cake_size: Optional[str] = None
    cake_flavor: Optional[str] = None
    cake_shape: Optional[str] = None
    pickup_date: Optional[datetime] = None
    pickup_time_slot: Optional[str] = None
    deposit: Optional[float] = None
    total_price: Optional[float] = None
    greeting_message: Optional[str] = None
    special_notes: Optional[str] = None
    inscription_text: Optional[str] = None
    inscription_color: Optional[str] = None
    inscription_position: Optional[str] = None
    status: Optional[OrderStatus] = None


class OrderStatusUpdate(BaseModel):
    status: OrderStatus


class OrderResponse(OrderBase):
    id: int
    status: OrderStatus
    pickup_slot: Optional[TimeSlot] = None
    balance: float
    created_at: datetime
    updated_at: datetime
    picked_up_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class OverdueOrderResponse(OrderResponse):
    overdue_hours: float


class CapacityConflictResponse(BaseModel):
    detail: str
    full_slots: List[str]
    available_slots: List[str]
    target_date: str


class DecorationTemplateBase(BaseModel):
    name: str = Field(..., max_length=50)
    inscription_text: Optional[str] = ""
    inscription_color: Optional[str] = ""
    inscription_position: Optional[str] = ""
    description: Optional[str] = ""
    sort_order: Optional[int] = 0


class DecorationTemplateCreate(DecorationTemplateBase):
    pass


class DecorationTemplateUpdate(BaseModel):
    name: Optional[str] = None
    inscription_text: Optional[str] = None
    inscription_color: Optional[str] = None
    inscription_position: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[int] = None
    sort_order: Optional[int] = None


class DecorationTemplateResponse(DecorationTemplateBase):
    id: int
    is_active: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DailyCapacityBase(BaseModel):
    date: date
    slot: TimeSlot
    max_orders: int = 3


class DailyCapacityCreate(DailyCapacityBase):
    pass


class DailyCapacityUpdate(BaseModel):
    max_orders: Optional[int] = None


class DailyCapacityResponse(DailyCapacityBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class SlotSaturation(BaseModel):
    slot: str
    slot_label: str
    current: int
    max_orders: int
    saturation: float


class DayCapacityResponse(BaseModel):
    date: str
    slots: List[SlotSaturation]
    total_current: int
    total_max: int


class WeekCapacityResponse(BaseModel):
    week_start: str
    week_end: str
    days: List[DayCapacityResponse]


class PaymentCreate(BaseModel):
    amount: float = Field(..., gt=0)
    method: PaymentMethod
    note: Optional[str] = ""


class PaymentResponse(BaseModel):
    id: int
    order_id: int
    amount: float
    method: PaymentMethod
    note: str
    paid_at: datetime

    class Config:
        from_attributes = True


class PaymentSummaryResponse(BaseModel):
    pending_balance_orders: int
    total_pending_balance: float
