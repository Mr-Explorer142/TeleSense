from datetime import datetime

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Feedback


def _seed_feedback(db_session: Session) -> None:
    db_session.add_all(
        [
            Feedback(
                text="Old network complaint about coverage.",
                sentiment="NEGATIVE",
                sentiment_score=0.91,
                category="network coverage",
                category_score=0.81,
                created_at=datetime(2026, 11, 1, 9, 0),
            ),
            Feedback(
                text="New network complaint about coverage.",
                sentiment="NEGATIVE",
                sentiment_score=0.93,
                category="network coverage",
                category_score=0.83,
                created_at=datetime(2026, 11, 15, 9, 0),
            ),
            Feedback(
                text="Internet speed is great now.",
                sentiment="POSITIVE",
                sentiment_score=0.97,
                category="internet speed",
                category_score=0.79,
                created_at=datetime(2026, 11, 20, 9, 0),
            ),
            Feedback(
                text="I was charged twice on my bill.",
                sentiment="NEGATIVE",
                sentiment_score=0.95,
                category="billing and recharge",
                category_score=0.74,
                created_at=datetime(2026, 11, 25, 9, 0),
            ),
        ]
    )
    db_session.commit()


def test_analyze_feedback_success(client: TestClient) -> None:
    response = client.post(
        "/feedback/analyze",
        json={"text": "The internet speed is terrible and keeps buffering."},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["id"] == 1
    assert body["sentiment"] == "NEGATIVE"
    assert body["sentiment_score"] == 0.88
    assert body["category"] == "internet speed"
    assert body["category_score"] == 0.77

    listing = client.get("/feedback")
    assert listing.status_code == 200
    assert listing.json()["total"] == 1


def test_analyze_feedback_rejects_short_text(client: TestClient) -> None:
    response = client.post("/feedback/analyze", json={"text": "Hi"})

    assert response.status_code == 422


def test_batch_upload_saves_valid_rows_and_reports_skips(
    client: TestClient,
) -> None:
    csv_content = (
        "text\n"
        "The internet speed is slow and buffers constantly.\n"
        "The app crashes every time I open it.\n"
        "   \n"
        "bad\n"
    )

    response = client.post(
        "/feedback/batch",
        files={"file": ("feedback.csv", csv_content, "text/csv")},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["total_rows"] == 4
    assert body["saved"] == 2
    assert body["skipped"] == 2
    assert [row["row"] for row in body["skipped_rows"]] == [4, 5]
    assert body["skipped_rows"][0]["reason"] == "empty text"
    assert body["summary"]["sentiment_counts"] == {"NEGATIVE": 2}
    assert body["summary"]["category_counts"] == {
        "internet speed": 1,
        "app issues": 1,
    }

    listing = client.get("/feedback")
    assert listing.json()["total"] == 2


def test_batch_upload_rejects_missing_text_column(client: TestClient) -> None:
    csv_content = "message\nA complaint without the right column.\n"

    response = client.post(
        "/feedback/batch",
        files={"file": ("feedback.csv", csv_content, "text/csv")},
    )

    assert response.status_code == 422
    assert "text" in response.json()["detail"]


def test_list_feedback_paginates_newest_first(
    client: TestClient,
    db_session: Session,
) -> None:
    _seed_feedback(db_session)

    response = client.get("/feedback?page=1&page_size=2")

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 4
    assert body["pages"] == 2
    assert [item["text"] for item in body["items"]] == [
        "I was charged twice on my bill.",
        "Internet speed is great now.",
    ]


def test_list_feedback_filters(
    client: TestClient,
    db_session: Session,
) -> None:
    _seed_feedback(db_session)

    by_category = client.get("/feedback?category=network%20coverage")
    assert by_category.status_code == 200
    assert by_category.json()["total"] == 2
    assert by_category.json()["items"][0]["text"] == (
        "New network complaint about coverage."
    )

    by_sentiment = client.get("/feedback?sentiment=POSITIVE")
    assert by_sentiment.status_code == 200
    assert by_sentiment.json()["total"] == 1

    by_date = client.get(
        "/feedback?date_from=2026-11-15&date_to=2026-11-20"
    )
    assert by_date.status_code == 200
    assert by_date.json()["total"] == 2


def test_list_feedback_rejects_inverted_date_range(
    client: TestClient,
) -> None:
    response = client.get(
        "/feedback?date_from=2026-12-06&date_to=2026-12-05"
    )

    assert response.status_code == 422
