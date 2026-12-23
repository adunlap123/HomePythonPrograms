import os

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base
from sqlalchemy.orm import sessionmaker


DEFAULT_DATABASE_URL = (
    r"sqlite:///\\192.168.2.20\Documents\finance.db"
)

DATABASE_URL = os.getenv(
    "FINANCE_DATABASE_URL",
    DEFAULT_DATABASE_URL
)

engine = create_engine(
    DATABASE_URL,
    connect_args={
        "check_same_thread": False
    }
)

SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False
)

Base = declarative_base()


def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()