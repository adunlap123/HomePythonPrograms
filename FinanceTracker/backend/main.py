import os
import sys
from fastapi import FastAPI
from fastapi import Depends
from auth.auth_router import router as auth_router
from auth.auth_dependencies import get_current_user
from auth.auth_users_router import router as users_router
from sqlalchemy import func
from database import Base
from database import engine
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from app.models.transaction import Transaction
from app.models.category import Category
from app.models.category_keyword import CategoryKeyword
from app.routers.transactions import router as transactions_router
from app.routers.categories import router as categories_router
from app.routers.imports import router as imports_router
from app.routers.dashboard import router as dashboard_router
from app.routers.category_keywords import router as category_keywords_router
from app.routers.budget_report import router as budget_report_router
from app.routers.networth_imports import router as networth_imports_router
from app.routers.networth_accounts import router as networth_accounts_router
from app.routers.networth_account_details import router as networth_account_details_router
from app.routers.networth_history import router as networth_history_router
from app.routers.networth_transactions import router as networth_transactions_router
from app.routers.networth_clear_month import router as networth_clear_month_router
from app.routers.networth_default_workbook import router as networth_default_workbook_router
from app.routers.networth_account_history import router as networth_account_history_router
# Register Net Worth models before creating database tables.
from networth_models import NetWorthAccount, NetWorthHolding, NetWorthTransaction

Base.metadata.create_all(bind=engine)

if getattr(sys, "frozen", False):

    BASE_DIR = sys._MEIPASS

else:

    BASE_DIR = os.path.dirname(
        os.path.abspath(__file__)
    )

STATIC_DIR = os.path.join(
    BASE_DIR,
    "static"
)


app = FastAPI(
    title="Finance Tracker API"
)
app.include_router(auth_router)
app.include_router(users_router)

app.mount(
    "/assets",
    StaticFiles(
        directory=os.path.join(
            STATIC_DIR,
            "assets"
        )
    ),
    name="assets"
)
app.include_router(
    imports_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    transactions_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    categories_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    category_keywords_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    dashboard_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    budget_report_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    networth_imports_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    networth_accounts_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    networth_account_details_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    networth_history_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    networth_transactions_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    networth_clear_month_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    networth_default_workbook_router,
    dependencies=[Depends(get_current_user)]
)
app.include_router(
    networth_account_history_router,
    dependencies=[Depends(get_current_user)]
)

#
# React home page
#
@app.get("/")
def home():

    return FileResponse(
        os.path.join(
            STATIC_DIR,
            "index.html"
        )
    )







