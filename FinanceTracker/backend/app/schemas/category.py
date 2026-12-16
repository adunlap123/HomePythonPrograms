from pydantic import BaseModel


class CategoryCreate(BaseModel):
    name: str
    budget: float | None = None
    notes: str | None = None

class CategoryUpdate(BaseModel):
    name: str
    budget: float | None = None
    notes: str | None = None