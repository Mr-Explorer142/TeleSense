"""Shared pytest fixtures for the TeleSense API tests.

Tests run against an in-memory SQLite database and a mocked ML service so
they do not require MySQL or Hugging Face model downloads.
"""

import os

# Configure the app for SQLite before any app module reads settings. The
# per-test engine below is what the API actually uses, but this keeps the
# module-level engine in app.database from pointing at MySQL.
os.environ["DATABASE_URL"] = "sqlite+pysqlite:///:memory:"

from collections.abc import Generator  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.engine import Engine  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app import models  # noqa: E402,F401 - registers tables on Base.metadata
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services.ml import AnalysisResult, ml_service  # noqa: E402

POSITIVE_WORDS = ("great", "good", "excellent", "happy", "love", "satisfied")


def _fake_analyze_text(text: str) -> AnalysisResult:
    """Deterministic stand-in for the Hugging Face pipelines."""
    lowered = text.lower()

    if any(word in lowered for word in POSITIVE_WORDS):
        sentiment = "POSITIVE"
        sentiment_score = 0.99
    else:
        sentiment = "NEGATIVE"
        sentiment_score = 0.88

    if "internet" in lowered or "speed" in lowered or "buffer" in lowered:
        category = "internet speed"
    elif any(word in lowered for word in ("bill", "charge", "recharge", "payment")):
        category = "billing and recharge"
    elif "app" in lowered or "crash" in lowered or "login" in lowered:
        category = "app issues"
    elif any(word in lowered for word in ("agent", "support", "service")):
        category = "customer service"
    elif any(word in lowered for word in ("package", "offer", "plan")):
        category = "packages and offers"
    else:
        category = "network coverage"

    return AnalysisResult(
        sentiment=sentiment,
        sentiment_score=sentiment_score,
        category=category,
        category_score=0.77,
    )


@pytest.fixture(autouse=True)
def mock_ml(monkeypatch: pytest.MonkeyPatch) -> None:
    """Skip model loading and replace ML inference with a fast fake."""
    monkeypatch.setattr(ml_service, "load_models", lambda: None)
    monkeypatch.setattr(
        "app.routers.feedback.analyze_text",
        _fake_analyze_text,
    )


@pytest.fixture()
def db_engine() -> Generator[Engine, None, None]:
    """Function-scoped in-memory SQLite engine with a fresh schema."""
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    try:
        yield engine
    finally:
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def db_session(db_engine: Engine) -> Generator[Session, None, None]:
    """Direct session for arranging test data."""
    testing_session = sessionmaker(
        bind=db_engine,
        autoflush=False,
        expire_on_commit=False,
    )
    session = testing_session()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(
    db_engine: Engine,
    mock_ml: None,
) -> Generator[TestClient, None, None]:
    """TestClient whose database dependency points at the test engine."""
    testing_session = sessionmaker(
        bind=db_engine,
        autoflush=False,
        expire_on_commit=False,
    )

    def override_get_db() -> Generator[Session, None, None]:
        db = testing_session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
