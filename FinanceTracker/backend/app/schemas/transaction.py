from datetime import date
from pydantic import BaseModel


class TransactionCreate(BaseModel):
    account_name: str
    transaction_date: date
    description: str
    amount: float
    category: str | None = None
    notes: str | None = None


class TransactionResponse(TransactionCreate):
    id: int
    imported_date: date | None = None
    class Config:
        from_attributes = True