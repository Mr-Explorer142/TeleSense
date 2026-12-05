import pytest
from pydantic import ValidationError

from app.schemas import FeedbackCreate


def test_feedback_create_accepts_valid_text() -> None:
    feedback = FeedbackCreate(text="The network is excellent.")

    assert feedback.text == "The network is excellent."


def test_feedback_create_rejects_short_text() -> None:
    with pytest.raises(ValidationError):
        FeedbackCreate(text="Hi")


def test_feedback_create_rejects_long_text() -> None:
    with pytest.raises(ValidationError):
        FeedbackCreate(text="x" * 2001)
