from fastapi import APIRouter
from fastapi import Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from database import get_db
from app.models.category import Category

router = APIRouter(
    prefix="/categories",
    tags=["Categories"]
)

@router.get("/")
def get_categories(
        db: Session = Depends(get_db)
):

    categories = (
        db.query(Category)
        .order_by(
            Category.name
        )
        .all()
    )

    return categories

@router.delete("/")
def clear_categories(
        db: Session = Depends(get_db)
):

    deleted = (
        db.query(Category)
        .delete()
    )

    db.commit()

    return {
        "message": "Categories cleared",
        "deleted_records": deleted
    }
