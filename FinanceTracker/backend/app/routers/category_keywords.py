from fastapi import APIRouter
from fastapi import Depends

from sqlalchemy.orm import Session

from database import get_db
from app.services.import_service import import_categories
from app.models.category import Category
from app.models.category_keyword import CategoryKeyword

router = APIRouter(
    prefix="/category-keywords",
    tags=["Category Keywords"]
)


@router.get("/")
def get_category_keywords(
        db: Session = Depends(get_db)
):

    return (
        db.query(CategoryKeyword)
        .order_by(CategoryKeyword.keyword)
        .all()
    )

@router.get("/by-category")
def keywords_by_category(
        db: Session = Depends(get_db)
):

    categories = (
        db.query(Category)
        .order_by(Category.name)
        .all()
    )

    result = []

    for category in categories:

        keywords = (
            db.query(CategoryKeyword)
            .filter(
                CategoryKeyword.category_id
                == category.id
            )
            .order_by(
                CategoryKeyword.keyword
            )
            .all()
        )

        result.append(
            {
                "category":
                    category.name,

                "budget":
                    category.budget,

                "keywords": [
                    k.keyword
                    for k in keywords
                ]
            }
        )

    return result

@router.delete("/")
def clear_keywords(
        db: Session = Depends(get_db)
):

    deleted = (
        db.query(CategoryKeyword)
        .delete()
    )

    db.commit()

    return {
        "deleted_records": deleted
    }

@router.post("/refresh")
def refresh_categories(
        db: Session = Depends(get_db)
):

    keyword_count = (
        db.query(CategoryKeyword)
        .delete()
    )

    category_count = (
        db.query(Category)
        .delete()
    )

    db.commit()

    result = import_categories(
        db,
        r"\\192.168.2.20\Documents\Fidelity.xlsx"
    )

    return {
        "message": "Categories refreshed",
        "deleted_keywords": keyword_count,
        "deleted_categories": category_count,
        "imported_categories": result["imported"]
    }