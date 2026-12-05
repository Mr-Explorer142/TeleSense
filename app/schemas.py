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


class BatchSkippedRow(BaseModel):
    row: int = Field(ge=1)
    reason: str


class BatchSummary(BaseModel):
    sentiment_counts: dict[str, int]
    category_counts: dict[str, int]


class FeedbackBatchResponse(BaseModel):
    total_rows: int = Field(ge=0)
    saved: int = Field(ge=0)
    skipped: int = Field(ge=0)
    skipped_rows: list[BatchSkippedRow]
    summary: BatchSummary
