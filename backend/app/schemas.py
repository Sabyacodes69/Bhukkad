from pydantic import BaseModel, EmailStr, Field, ConfigDict, model_validator
from typing import Literal

class LoginRequest(BaseModel):
    login_id: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=128)

class PasswordChange(BaseModel):
    current_password: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    display_name: str

class RestaurantCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    owner_name: str = Field(min_length=2, max_length=120)
    owner_email: EmailStr
    phone: str = Field(min_length=8, max_length=20)

class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)

class MenuItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    description: str = Field(default="", max_length=2000)
    image_url: str = Field(default="", max_length=500)
    price: float = Field(gt=0, le=1000000)
    category_id: int | None = None
    is_available: bool = True

class MenuItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=140)
    description: str | None = Field(default=None, max_length=2000)
    image_url: str | None = Field(default=None, max_length=500)
    price: float | None = Field(default=None, gt=0, le=1000000)
    category_id: int | None = None
    is_available: bool | None = None

class OrderLineCreate(BaseModel):
    menu_item_id: int
    quantity: int = Field(ge=1, le=50)

class PublicOrderCreate(BaseModel):
    customer_name: str = Field(min_length=2, max_length=120)
    customer_phone: str = Field(min_length=8, max_length=20)
    notes: str = Field(default="", max_length=1000)
    order_type: Literal["takeaway", "dine_in", "delivery"] = "takeaway"
    payment_method: Literal["cash", "upi_at_pickup"]
    items: list[OrderLineCreate] = Field(min_length=1, max_length=30)

class OrderTypeSettingsUpdate(BaseModel):
    takeaway_enabled: bool = True
    dine_in_enabled: bool = True
    delivery_enabled: bool = True

    @model_validator(mode="after")
    def require_available_order_type(self):
        if not (self.takeaway_enabled or self.dine_in_enabled or self.delivery_enabled):
            raise ValueError("At least one order type must be enabled")
        return self

class OrderStatusUpdate(BaseModel):
    status: Literal["accepted", "preparing", "ready", "completed", "cancelled"]

class PaymentUpdate(BaseModel):
    payment_status: Literal["paid", "pending"]

class RestaurantStatusUpdate(BaseModel):
    is_active: bool
