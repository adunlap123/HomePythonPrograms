import os
import sys
from fastapi import FastAPI
from sqlalchemy import func
from database import Base
from database import engine

from fastapi.middleware.cors import CORSMiddleware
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
app.include_router(imports_router)
app.include_router(transactions_router)
app.include_router(categories_router)
app.include_router(category_keywords_router)
app.include_router(dashboard_router)
app.include_router(budget_report_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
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







