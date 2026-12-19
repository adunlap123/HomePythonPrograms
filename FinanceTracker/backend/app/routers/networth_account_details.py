"""Edit a single monthly Net Worth investment or balance.

Install at backend/app/routers/networth_account_details.py.
Import and include router in backend/main.py.
The route does not change account identifiers or snapshots in other months.
"""
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy.orm import Session

from database import get_db
from networth_models import NetWorthHolding

router = APIRouter(prefix="/networth", tags=["Net Worth Account Details"])

CENT = Decimal("0.01")


def parse_decimal(value):
    if value is None or isinstance(value, bool):
        raise ValueError("Enter a numeric value")
    try:
        parsed = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        raise ValueError("Enter a valid number")
    if not parsed.is_finite():
        raise ValueError("Enter a finite number")
    return parsed


class DetailUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # Price * quantity determines the value of individual investment holdings.
    quantity: Decimal | None = None
    price: Decimal | None = None
    cost_basis: Decimal | None = None
    description: str | None = Field(default=None, max_length=250)
    # Only used when record_type == BALANCE.
    balance: Decimal | None = None

    @field_validator("quantity", "price", "cost_basis", "balance", mode="before")
    @classmethod
    def validate_number(cls, value):
        if value is None:
            return None
        return parse_decimal(value)

    @model_validator(mode="after")
    def validate_fields(self):
        for field_name in ("quantity", "price"):
            value = getattr(self, field_name)
            if value is not None and value < 0:
                raise ValueError(f"{field_name} cannot be negative")
        return self


@router.patch("/account-details/{detail_id}")
def update_account_detail(detail_id: int, changes: DetailUpdate, db: Session = Depends(get_db)):
    detail = db.query(NetWorthHolding).filter(NetWorthHolding.id == detail_id).first()
    if detail is None:
        raise HTTPException(404, "Account detail not found")

    fields = changes.model_fields_set
    is_balance = detail.record_type == "BALANCE"

    if is_balance:
        if any(key in fields for key in ("quantity", "price", "cost_basis")):
            raise HTTPException(422, "Balance-only accounts do not have editable quantity, price, or cost basis")
        if "balance" in fields:
            if changes.balance is None:
                raise HTTPException(422, "Balance cannot be empty")
            calculated = changes.balance.quantize(CENT, rounding=ROUND_HALF_UP)
        else:
            calculated = detail.value
    else:
        if "balance" in fields:
            raise HTTPException(422, "Market value cannot be edited directly for investments")
        qty = changes.quantity if "quantity" in fields else detail.quantity
        price = changes.price if "price" in fields else detail.price
        if "quantity" in fields or "price" in fields:
            if qty is None or price is None:
                raise HTTPException(422, "A quantity and price are required to calculate investment value")
            try:
                calculated = (qty * price).quantize(CENT, rounding=ROUND_HALF_UP)
            except InvalidOperation:
                raise HTTPException(422, "Quantity multiplied by price exceeds the supported range")
        else:
            # Preserve cached imported value if only metadata/cost basis changes.
            calculated = detail.value

    # The existing schema is Numeric(20, 8) for quantity, Numeric(20, 6)
    # for price, and Numeric(20, 2) for value. Reject silent rounding.
    if not is_balance:
        if qty is not None and qty != qty.quantize(Decimal("0.00000001")):
            raise HTTPException(422, "Quantity supports at most 8 decimal places")
        if price is not None and price != price.quantize(Decimal("0.000001")):
            raise HTTPException(422, "Price supports at most 6 decimal places")
    if abs(calculated) >= Decimal("1000000000000000000"):
        raise HTTPException(422, "Value is too large")

    if "description" in fields:
        detail.description = changes.description or ""
    if is_balance:
        detail.value = calculated
    else:
        detail.quantity = qty
        detail.price = price
        detail.value = calculated
        if "cost_basis" in fields:
            detail.cost_basis = changes.cost_basis

    try:
        db.commit()
        db.refresh(detail)
    except Exception:
        db.rollback()
        raise

    return {
        "saved": True,
        "detail_id": detail.id,
        "account_id": detail.account_id,
        "snapshot_month": detail.snapshot_month,
        "snapshot_year": detail.snapshot_year,
        "record_type": detail.record_type,
        "quantity": str(detail.quantity) if detail.quantity is not None else None,
        "price": str(detail.price) if detail.price is not None else None,
        "cost_basis": str(detail.cost_basis) if detail.cost_basis is not None else None,
        "value": str(detail.value),
    }
