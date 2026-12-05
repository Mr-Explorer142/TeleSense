from datetime import date, datetime, time, timedelta

import pandas as pd
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Feedback
from app.schemas import (
    AnalyticsSummaryResponse,
    AnalyticsTrendsResponse,
    CategoryCountItem,
    CategoryNegativeRateItem,
    DailyTrendPoint,
    SentimentSplitItem,
)

SUMMARY_COLUMNS = ("sentiment", "category")
TREND_COLUMNS = ("created_at", "sentiment")


def _empty_summary() -> AnalyticsSummaryResponse:
    return AnalyticsSummaryResponse(
        total_feedback=0,
        sentiment_split=[],
        category_counts=[],
        negative_rate_by_category=[],
        top_complaint_category=None,
    )


def _build_summary(frame: pd.DataFrame) -> AnalyticsSummaryResponse:
    total_feedback = int(frame.shape[0])
    if total_feedback == 0:
        return _empty_summary()

    sentiments = (
        frame["sentiment"].fillna("UNKNOWN").astype(str).str.upper()
    )
    categories = (
        frame["category"].fillna("uncategorized").astype(str).str.lower()
    )

    sentiment_counts = (
        sentiments.value_counts()
        .rename_axis("sentiment")
        .reset_index(name="count")
        .sort_values(["count", "sentiment"], ascending=[False, True])
    )
    sentiment_split = [
        SentimentSplitItem(
            sentiment=str(row.sentiment),
            count=int(row.count),
            percentage=round(int(row.count) / total_feedback * 100, 2),
        )
        for row in sentiment_counts.itertuples(index=False)
    ]

    category_counts_frame = (
        categories.value_counts()
        .rename_axis("category")
        .reset_index(name="count")
        .sort_values(["count", "category"], ascending=[False, True])
    )
    category_counts = [
        CategoryCountItem(category=str(row.category), count=int(row.count))
        for row in category_counts_frame.itertuples(index=False)
    ]

    grouped = (
        pd.DataFrame(
            {
                "category": categories,
                "is_negative": sentiments.eq("NEGATIVE"),
            }
        )
        .groupby("category", as_index=False)
        .agg(
            total_count=("is_negative", "size"),
            negative_count=("is_negative", "sum"),
        )
    )
    grouped["negative_rate"] = (
        grouped["negative_count"] / grouped["total_count"] * 100
    ).round(2)
    grouped = grouped.sort_values(
        ["negative_rate", "negative_count", "category"],
        ascending=[False, False, True],
    )

    negative_rate_by_category = [
        CategoryNegativeRateItem(
            category=str(row.category),
            total_count=int(row.total_count),
            negative_count=int(row.negative_count),
            negative_rate=float(row.negative_rate),
        )
        for row in grouped.itertuples(index=False)
    ]

    negative_grouped = grouped[grouped["negative_count"] > 0].sort_values(
        ["negative_count", "category"],
        ascending=[False, True],
    )
    top_complaint_category = (
        str(negative_grouped.iloc[0]["category"])
        if not negative_grouped.empty
        else None
    )

    return AnalyticsSummaryResponse(
        total_feedback=total_feedback,
        sentiment_split=sentiment_split,
        category_counts=category_counts,
        negative_rate_by_category=negative_rate_by_category,
        top_complaint_category=top_complaint_category,
    )


def _build_trends(frame: pd.DataFrame) -> AnalyticsTrendsResponse:
    if frame.empty:
        return AnalyticsTrendsResponse(points=[])

    trends = frame.dropna(subset=["created_at"]).copy()
    if trends.empty:
        return AnalyticsTrendsResponse(points=[])

    trends["trend_date"] = pd.to_datetime(trends["created_at"]).dt.date
    trends["is_negative"] = (
        trends["sentiment"].fillna("").astype(str).str.upper().eq("NEGATIVE")
    )

    grouped = (
        trends.groupby("trend_date", as_index=False)
        .agg(
            total_count=("is_negative", "size"),
            negative_count=("is_negative", "sum"),
        )
        .sort_values("trend_date")
    )
    grouped["negative_rate"] = (
        grouped["negative_count"] / grouped["total_count"] * 100
    ).round(2)

    points = [
        DailyTrendPoint(
            date=row.trend_date,
            total_count=int(row.total_count),
            negative_count=int(row.negative_count),
            negative_rate=float(row.negative_rate),
        )
        for row in grouped.itertuples(index=False)
    ]
    return AnalyticsTrendsResponse(points=points)


def get_summary(db: Session) -> AnalyticsSummaryResponse:
    rows = db.execute(select(Feedback.sentiment, Feedback.category)).all()
    frame = pd.DataFrame(rows, columns=SUMMARY_COLUMNS)
    return _build_summary(frame)


def get_trends(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
) -> AnalyticsTrendsResponse:
    statement = select(Feedback.created_at, Feedback.sentiment)

    if date_from is not None:
        statement = statement.where(
            Feedback.created_at >= datetime.combine(date_from, time.min)
        )
    if date_to is not None:
        statement = statement.where(
            Feedback.created_at
            < datetime.combine(date_to + timedelta(days=1), time.min)
        )

    rows = db.execute(statement).all()
    frame = pd.DataFrame(rows, columns=TREND_COLUMNS)
    return _build_trends(frame)
