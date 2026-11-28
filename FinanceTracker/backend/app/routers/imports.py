from fastapi import APIRouter
from fastapi import Depends
from sqlalchemy.orm import Session
from database import get_db
from app.services.import_service import (
    import_fidelity_file,
    import_categories
)

router = APIRouter(
    prefix="/imports",
    tags=["Imports"]
)


@router.post("/fidelity")
def import_fidelity(
        db: Session = Depends(get_db)
):

    return import_fidelity_file(
        db,
        r"D:\Fidelity.xlsx"
    )

@router.post("/categories")
def load_categories(
        db: Session = Depends(get_db)
):

    return import_categories(
        db,
        r"D:\Fidelity.xlsx"
    )
