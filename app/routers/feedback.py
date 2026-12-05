import csv
import io
import logging
from collections import Counter
from datetime import date, datetime, time, timedelta
from typing import Any

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Feedback
from app.schemas import (
    BatchSkippedRow,
    BatchSummary,
    FeedbackBatchResponse,
    FeedbackCreate,
    FeedbackListResponse,
    FeedbackOut,
)
from app.services.ml import AnalysisResult, analyze_text

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/feedback", tags=["feedback"])

MAX_BATCH_ROWS = 500
ALLOWED_CSV_CONTENT_TYPES = {
    "text/csv",
    "application/csv",
    "application/vnd.ms-excel",
    "text/plain",
}


def _analysis_to_feedback(text: str, analysis: AnalysisResult) -> Feedback:
    return Feedback(
        text=text,
        sentiment=analysis.sentiment,
        sentiment_score=analysis.sentiment_score,
        category=analysis.category,
        category_score=analysis.category_score,
    )


def _read_csv_rows(file: UploadFile) -> list[tuple[int, str]]:
    filename = file.filename or ""
    if not filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="File must have a .csv extension.",
        )

    content_type = (file.content_type or "").split(";")[0].strip().lower()
    if content_type not in ALLOWED_CSV_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="File must be a CSV upload.",
        )

    file.file.seek(0)
    raw_content = file.file.read()
    if not raw_content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file is empty.",
        )

    try:
        content = raw_content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file must be UTF-8 encoded.",
        ) from exc

    if "\x00" in content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file appears to contain binary data.",
        )

    try:
        reader = csv.DictReader(io.StringIO(content, newline=""))
        if reader.fieldnames is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="CSV file is empty.",
            )
        if "text" not in reader.fieldnames:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="CSV file must contain a 'text' column.",
            )

        rows: list[tuple[int, str]] = []
        for row_number, row in enumerate(reader, start=2):
            rows.append((row_number, row.get("text") or ""))
            if len(rows) > MAX_BATCH_ROWS:
                raise HTTPException(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    detail=f"CSV upload exceeds the {MAX_BATCH_ROWS}-row limit.",
                )
    except csv.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file could not be parsed.",
        ) from exc

    return rows


@router.post(
    "/analyze",
    response_model=FeedbackOut,
    status_code=status.HTTP_201_CREATED,
)
def analyze_feedback(
    payload: FeedbackCreate,
    db: Session = Depends(get_db),
) -> Feedback:
    try:
        analysis = analyze_text(payload.text)
    except RuntimeError as exc:
        logger.exception("ML analysis failed for feedback.")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Text analysis is currently unavailable.",
        ) from exc
    except Exception as exc:
        logger.exception("Unexpected error while analyzing feedback.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to analyze feedback.",
        ) from exc

    feedback = _analysis_to_feedback(payload.text, analysis)

    try:
        db.add(feedback)
        db.commit()
        db.refresh(feedback)
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Failed to save analyzed feedback.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save feedback.",
        ) from exc

    return feedback


@router.post("/batch", response_model=FeedbackBatchResponse)
def analyze_feedback_batch(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> FeedbackBatchResponse:
    rows = _read_csv_rows(file)

    feedback_rows: list[Feedback] = []
    skipped_rows: list[BatchSkippedRow] = []
    sentiment_counts: Counter[str] = Counter()
    category_counts: Counter[str] = Counter()

    for row_number, raw_text in rows:
        text = raw_text.strip()
        if not text:
            skipped_rows.append(
                BatchSkippedRow(row=row_number, reason="empty text")
            )
            continue

        try:
            FeedbackCreate(text=text)
        except ValidationError:
            skipped_rows.append(
                BatchSkippedRow(
                    row=row_number,
                    reason="text must be between 5 and 2000 characters",
                )
            )
            continue

        try:
            analysis = analyze_text(text)
        except RuntimeError as exc:
            logger.exception("ML analysis failed for CSV row %s.", row_number)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "Text analysis is currently unavailable. "
                    "No feedback rows were saved."
                ),
            ) from exc
        except Exception as exc:
            logger.exception(
                "Unexpected error while analyzing CSV row %s.", row_number
            )
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to analyze the CSV. No feedback rows were saved.",
            ) from exc

        feedback_rows.append(_analysis_to_feedback(text, analysis))
        sentiment_counts[analysis.sentiment] += 1
        category_counts[analysis.category] += 1

    if feedback_rows:
        try:
            db.add_all(feedback_rows)
            db.commit()
        except SQLAlchemyError as exc:
            db.rollback()
            logger.exception("Failed to save analyzed CSV feedback.")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to save the analyzed feedback.",
            ) from exc

    return FeedbackBatchResponse(
        total_rows=len(rows),
        saved=len(feedback_rows),
        skipped=len(skipped_rows),
        skipped_rows=skipped_rows,
        summary=BatchSummary(
            sentiment_counts=dict(sentiment_counts),
            category_counts=dict(category_counts),
        ),
    )


@router.get("", response_model=FeedbackListResponse)
def list_feedback(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    category: str | None = Query(default=None, min_length=1, max_length=50),
    sentiment: str | None = Query(default=None, min_length=1, max_length=20),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    db: Session = Depends(get_db),
) -> FeedbackListResponse:
    if date_from is not None and date_to is not None and date_from > date_to:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="date_from must be on or before date_to.",
        )

    filters: list[Any] = []
    if category is not None:
        filters.append(Feedback.category == category.strip().lower())
    if sentiment is not None:
        filters.append(Feedback.sentiment == sentiment.strip().upper())
    if date_from is not None:
        filters.append(
            Feedback.created_at >= datetime.combine(date_from, time.min)
        )
    if date_to is not None:
        filters.append(
            Feedback.created_at
            < datetime.combine(date_to + timedelta(days=1), time.min)
        )

    try:
        total = db.scalar(
            select(func.count(Feedback.id)).where(*filters)
        ) or 0

        statement = (
            select(Feedback)
            .where(*filters)
            .order_by(Feedback.created_at.desc(), Feedback.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        items = list(db.scalars(statement))
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Failed to retrieve feedback.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve feedback.",
        ) from exc

    pages = (total + page_size - 1) // page_size

    return FeedbackListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )
