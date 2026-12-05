from datetime import datetime

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Feedback


def _seed_feedback(db_session: Session) -> None:
    db_session.add_all(
        [
            Feedback(
                text="No coverage at home.",
                sentiment="NEGATIVE",
                sentiment_score=0.9,
                category="network coverage",
                category_score=0.8,
                created_at=datetime(2026, 12, 1, 9, 0),
            ),
            Feedback(
                text="The app keeps crashing.",
                sentiment="NEGATIVE",
                sentiment_score=0.9,
                category="app issues",
                category_score=0.8,
                created_at=datetime(2026, 12, 1, 18, 0),
            ),
            Feedback(
                text="Coverage is great in my area.",
                sentiment="POSITIVE",
                sentiment_score=0.9,
                category="network coverage",
                category_score=0.8,
                created_at=datetime(2026, 12, 2, 9, 0),
            ),
            Feedback(
                text="The app froze again today.",
                sentiment="NEGATIVE",
                sentiment_score=0.9,
                category="app issues",
                category_score=0.8,
                created_at=datetime(2026, 12, 2, 18, 0),
            ),
        ]
    )
    db_session.commit()


def test_analytics_summary(
    client: TestClient,
    db_session: Session,
) -> None:
    _seed_feedback(db_session)

    response = client.get("/analytics/summary")

    assert response.status_code == 200
    body = response.json()
    assert body["total_feedback"] == 4

    sentiment_split = {
        item["sentiment"]: (item["count"], item["percentage"])
        for item in body["sentiment_split"]
    }
    assert sentiment_split == {
        "NEGATIVE": (3, 75.0),
        "POSITIVE": (1, 25.0),
    }

    category_counts = {
        item["category"]: item["count"] for item in body["category_counts"]
    }
    assert category_counts == {"app issues": 2, "network coverage": 2}

    negative_rates = {
        item["category"]: (
            item["total_count"],
            item["negative_count"],
            item["negative_rate"],
        )
        for item in body["negative_rate_by_category"]
    }
    assert negative_rates == {
        "app issues": (2, 2, 100.0),
        "network coverage": (2, 1, 50.0),
    }
    assert body["top_complaint_category"] == "app issues"


def test_analytics_summary_empty_database(client: TestClient) -> None:
    response = client.get("/analytics/summary")

    assert response.status_code == 200
    assert response.json() == {
        "total_feedback": 0,
        "sentiment_split": [],
        "category_counts": [],
        "negative_rate_by_category": [],
        "top_complaint_category": None,
    }


def test_analytics_trends(
    client: TestClient,
    db_session: Session,
) -> None:
    _seed_feedback(db_session)

    response = client.get("/analytics/trends")

    assert response.status_code == 200
    assert response.json()["points"] == [
        {
            "date": "2026-12-01",
            "total_count": 2,
            "negative_count": 2,
            "negative_rate": 100.0,
        },
        {
            "date": "2026-12-02",
            "total_count": 2,
            "negative_count": 1,
            "negative_rate": 50.0,
        },
    ]


def test_analytics_trends_date_filter(
    client: TestClient,
    db_session: Session,
) -> None:
    _seed_feedback(db_session)

    response = client.get(
        "/analytics/trends?date_from=2026-12-02&date_to=2026-12-02"
    )

    assert response.status_code == 200
    assert response.json()["points"] == [
        {
            "date": "2026-12-02",
            "total_count": 2,
            "negative_count": 1,
            "negative_rate": 50.0,
        }
    ]


def test_analytics_trends_empty_database(client: TestClient) -> None:
    response = client.get("/analytics/trends")

    assert response.status_code == 200
    assert response.json() == {"points": []}
