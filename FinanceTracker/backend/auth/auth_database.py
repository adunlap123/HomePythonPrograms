import os

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker


DEFAULT_AUTH_DATABASE_URL = (
    r"sqlite:///\\192.168.2.20\Documents\finance_auth.db"
)

AUTH_DATABASE_URL = os.getenv(
    "FINANCE_AUTH_DATABASE_URL",
    DEFAULT_AUTH_DATABASE_URL
)

auth_engine = create_engine(
    AUTH_DATABASE_URL,
    connect_args={
        "check_same_thread": False
    }
)

AuthSessionLocal = sessionmaker(
    bind=auth_engine,
    autocommit=False,
    autoflush=False
)

AuthBase = declarative_base()


def get_auth_db():
    db = AuthSessionLocal()

    try:
        yield db
    finally:
        db.close()