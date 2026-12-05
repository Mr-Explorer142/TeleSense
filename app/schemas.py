from datetime import date, datetime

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


class SentimentSplitItem(BaseModel):
    sentiment: str
    count: int = Field(ge=0)
    percentage: float = Field(ge=0, le=100)


class CategoryCountItem(BaseModel):
    category: str
    count: int = Field(ge=0)


class CategoryNegativeRateItem(BaseModel):
    category: str
    total_count: int = Field(ge=0)
    negative_count: int = Field(ge=0)
    negative_rate: float = Field(ge=0, le=100)


class AnalyticsSummaryResponse(BaseModel):
    total_feedback: int = Field(ge=0)
    sentiment_split: list[SentimentSplitItem]
    category_counts: list[CategoryCountItem]
    negative_rate_by_category: list[CategoryNegativeRateItem]
    top_complaint_category: str | None = None


class DailyTrendPoint(BaseModel):
    date: date
    total_count: int = Field(ge=0)
    negative_count: int = Field(ge=0)
    negative_rate: float = Field(ge=0, le=100)


class AnalyticsTrendsResponse(BaseModel):
    points: list[DailyTrendPoint]
