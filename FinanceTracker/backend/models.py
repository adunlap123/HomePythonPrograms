from sqlalchemy import Column,Integer,String,Float,Date
from database import Base
class Transaction(Base):
    __tablename__="transactions"
    id=Column(Integer,primary_key=True)
    account_name=Column(String)
    transaction_date=Column(Date)
    description=Column(String)
    amount=Column(Float)
