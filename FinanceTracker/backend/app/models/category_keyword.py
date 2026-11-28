from sqlalchemy import Column
from sqlalchemy import Integer
from sqlalchemy import String
from sqlalchemy import ForeignKey

from database import Base


class CategoryKeyword(Base):

    __tablename__ = "category_keywords"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    category_id = Column(
        Integer,
        ForeignKey("categories.id")
    )

    keyword = Column(
        String,
        nullable=False
    )