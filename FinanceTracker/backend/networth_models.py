"""Net Worth Tracker models. Uses the existing Base from database.py."""
from datetime import datetime
from sqlalchemy import (
    Boolean, Column, Date, DateTime, ForeignKey, Integer,
    Numeric, String, UniqueConstraint, Index
)
from database import Base


class NetWorthAccount(Base):
    __tablename__ = "networth_accounts"

    id = Column(Integer, primary_key=True)
    institution = Column(String(100), nullable=False)
    account_name = Column(String(200), nullable=False)  # Original imported name, immutable
    display_name = Column(String(200), nullable=True)  # User-facing override
    display_institution = Column(String(100), nullable=True)  # User-facing override
    notes = Column(String(2000), nullable=True)
    account_number = Column(String(100))
    account_type = Column(String(100))
    asset_or_liability = Column(String(20), nullable=False, default="ASSET")
    include_in_networth = Column(Boolean, nullable=False, default=True)
    source_sheet = Column(String(80), nullable=False)
    __table_args__ = (
        UniqueConstraint("source_sheet", "institution", "account_name", "account_number", name="uq_nw_account_source"),
    )


class NetWorthHolding(Base):
    __tablename__ = "networth_holdings"

    id = Column(Integer, primary_key=True)
    account_id = Column(Integer, ForeignKey("networth_accounts.id"), nullable=False)
    snapshot_year = Column(Integer, nullable=False)
    snapshot_month = Column(Integer, nullable=False)
    record_type = Column(String(20), nullable=False)  # HOLDING or BALANCE
    symbol = Column(String(80))
    description = Column(String(250))
    quantity = Column(Numeric(20, 8))
    price = Column(Numeric(20, 6))
    value = Column(Numeric(20, 2), nullable=False)
    cost_basis = Column(Numeric(20, 2))
    source_sheet = Column(String(80), nullable=False)
    imported_at = Column(DateTime, nullable=False, default=datetime.now)
    __table_args__ = (
        Index("ix_nw_holdings_period_account", "snapshot_year", "snapshot_month", "account_id"),
    )


class NetWorthTransaction(Base):
    __tablename__ = "networth_transactions"

    id = Column(Integer, primary_key=True)
    account_id = Column(Integer, ForeignKey("networth_accounts.id"), nullable=False)
    transaction_date = Column(Date, nullable=False)
    description = Column(String(500))
    transaction_type = Column(String(150))
    symbol = Column(String(80))
    quantity = Column(Numeric(20, 8))
    price = Column(Numeric(20, 6))
    amount = Column(Numeric(20, 2))
    source_sheet = Column(String(80), nullable=False)
    source_row = Column(Integer)
    imported_at = Column(DateTime, nullable=False, default=datetime.now)
    __table_args__ = (
        Index("ix_nw_transactions_date_account", "transaction_date", "account_id"),
    )
