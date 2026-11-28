from sqlalchemy import Column
from sqlalchemy import Integer
from sqlalchemy import String
from sqlalchemy import Float
from sqlalchemy import Date
from datetime import date

from database import Base


class Transaction(Base):

    __tablename__ = "transactions"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    account_name = Column(String)

    transaction_date = Column(Date)

    imported_date = Column(
        Date,
        default=date.today
    )

    description = Column(String)

    amount = Column(Float)

    category = Column(String)

    notes = Column(String)