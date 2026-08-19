from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List
import uuid
from datetime import datetime, timezone

class PartUsed(BaseModel):
    product_id: str
    product_name: str
    quantity: int = Field(gt=0)
    unit_price: float = Field(ge=0)

class RepairJob(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    job_id: str
    customer_name: str
    customer_phone: str
    customer_email: Optional[str] = None
    customer_id: Optional[str] = None
    device_brand: Optional[str] = None
    device_model: str
    imei: Optional[str] = None
    image_url: Optional[str] = None
    is_urgent: bool = False
    problem: str
    cost_estimate: float = Field(ge=0)
    actual_cost: Optional[float] = Field(default=None, ge=0)
    advance: float = Field(ge=0, default=0.0)
    expected_delivery: Optional[str] = None
    payment_method: Optional[str] = None
    status: str
    notes: Optional[str] = None
    parts_used: Optional[List[PartUsed]] = None
    payment_status: str = "Unpaid"
    created_by: str
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    updated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    completed_at: Optional[str] = None
    terminal_at: Optional[str] = None

class RepairJobCreate(BaseModel):
    id: Optional[str] = None
    customer_name: str
    customer_phone: str
    customer_email: Optional[str] = None
    customer_id: Optional[str] = None
    device_brand: str
    device_model: str
    imei: Optional[str] = None
    image_url: Optional[str] = None
    is_urgent: bool = False
    problem: str
    cost_estimate: float = Field(ge=0)
    advance: float = Field(ge=0, default=0.0)
    expected_delivery: Optional[str] = None
    notes: Optional[str] = None
    parts_used: Optional[List[PartUsed]] = None

class RepairJobUpdate(BaseModel):
    status: Optional[str] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    customer_email: Optional[str] = None
    device_brand: Optional[str] = None
    device_model: Optional[str] = None
    imei: Optional[str] = None
    problem: Optional[str] = None
    cost_estimate: Optional[float] = Field(default=None, ge=0)
    actual_cost: Optional[float] = Field(default=None, ge=0)
    advance: Optional[float] = Field(default=None, ge=0)
    expected_delivery: Optional[str] = None
    payment_method: Optional[str] = None
    notes: Optional[str] = None
    parts_used: Optional[List[PartUsed]] = None
    payment_status: Optional[str] = None
    image_url: Optional[str] = None
    is_urgent: Optional[bool] = None
