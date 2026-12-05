import logging
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import AnalyticsSummaryResponse, AnalyticsTrendsResponse
from app.services import analytics as analytics_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/summary", response_model=AnalyticsSummaryResponse)
def analytics_summary(
    db: Session = Depends(get_db),
) -> AnalyticsSummaryResponse:
    try:
        return analytics_service.get_summary(db)
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Failed to build analytics summary.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to build analytics summary.",
        ) from exc


@router.get("/trends", response_model=AnalyticsTrendsResponse)
def analytics_trends(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    db: Session = Depends(get_db),
) -> AnalyticsTrendsResponse:
    if date_from is not None and date_to is not None and date_from > date_to:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="date_from must be on or before date_to.",
        )

    try:
        return analytics_service.get_trends(
            db,
            date_from=date_from,
            date_to=date_to,
        )
    except SQLAlchemyError as exc:
        db.rollback()
        logger.exception("Failed to build analytics trends.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to build analytics trends.",
        ) from exc
