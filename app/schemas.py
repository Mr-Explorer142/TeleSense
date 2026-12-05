from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class FeedbackCreate(BaseModel):
    text: str = Field(min_length=5, max_length=2000)


class FeedbackOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    text: str
    sentiment: str | None = None
    sentiment_score: float | None = None
    category: str | None = None
    category_score: float | None = None
    created_at: datetime


class FeedbackListResponse(BaseModel):
    items: list[FeedbackOut]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    page_size: int = Field(ge=1)
    pages: int = Field(ge=0)
