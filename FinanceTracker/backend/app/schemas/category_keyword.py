from pydantic import BaseModel


class KeywordCreate(BaseModel):
    keyword: str