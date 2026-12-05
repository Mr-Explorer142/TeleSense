import logging
from dataclasses import dataclass
from threading import Lock
from typing import Any, ClassVar, Final

from transformers import pipeline

logger = logging.getLogger(__name__)

SENTIMENT_MODEL_ID: Final = "distilbert-base-uncased-finetuned-sst-2-english"
CATEGORY_MODEL_ID: Final = "valhalla/distilbart-mnli-12-1"
CATEGORY_LABELS: Final[tuple[str, ...]] = (
    "network coverage",
    "internet speed",
    "billing and recharge",
    "customer service",
    "packages and offers",
    "app issues",
)
MAX_TOKENS: Final = 512


@dataclass(frozen=True, slots=True)
class AnalysisResult:
    sentiment: str
    sentiment_score: float
    category: str
    category_score: float


class MLService:
    """Singleton that owns the CPU-only Hugging Face pipelines."""

    _instance: ClassVar["MLService | None"] = None
    _singleton_lock: ClassVar[Lock] = Lock()

    def __new__(cls) -> "MLService":
        if cls._instance is None:
            with cls._singleton_lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self) -> None:
        if getattr(self, "_initialized", False):
            return

        self._sentiment_pipeline: Any | None = None
        self._category_pipeline: Any | None = None
        self._load_lock = Lock()
        self._initialized = True

    @property
    def is_loaded(self) -> bool:
        return (
            self._sentiment_pipeline is not None
            and self._category_pipeline is not None
        )

    def load_models(self) -> None:
        """Load both pipelines once. Safe to call repeatedly."""
        if self.is_loaded:
            return

        with self._load_lock:
            if self.is_loaded:
                return

            logger.info("Loading sentiment model '%s' on CPU.", SENTIMENT_MODEL_ID)
            try:
                sentiment_pipeline = pipeline(
                    "sentiment-analysis",
                    model=SENTIMENT_MODEL_ID,
                    tokenizer=SENTIMENT_MODEL_ID,
                    device=-1,
                )
                logger.info(
                    "Loading category model '%s' on CPU.", CATEGORY_MODEL_ID
                )
                category_pipeline = pipeline(
                    "zero-shot-classification",
                    model=CATEGORY_MODEL_ID,
                    tokenizer=CATEGORY_MODEL_ID,
                    device=-1,
                )
            except Exception as exc:
                logger.exception("Failed to load the TeleSense ML models.")
                raise RuntimeError(
                    "Failed to load the TeleSense ML models."
                ) from exc

            # Assign only after both models load successfully.
            self._sentiment_pipeline = sentiment_pipeline
            self._category_pipeline = category_pipeline
            logger.info("TeleSense ML models are loaded and ready on CPU.")

    @staticmethod
    def _truncate_text(text: str, tokenizer: Any) -> str:
        """Truncate text to at most MAX_TOKENS model tokens."""
        encoded = tokenizer(
            text,
            truncation=True,
            max_length=MAX_TOKENS,
            add_special_tokens=False,
        )
        return tokenizer.decode(
            encoded["input_ids"],
            skip_special_tokens=True,
        )

    def analyze_text(self, text: str) -> AnalysisResult:
        if not isinstance(text, str):
            raise TypeError("text must be a string")

        normalized_text = text.strip()
        if not normalized_text:
            raise ValueError("text must not be empty")

        if not self.is_loaded:
            raise RuntimeError(
                "ML models are not loaded. Call load_models() during startup."
            )

        sentiment_pipeline = self._sentiment_pipeline
        category_pipeline = self._category_pipeline
        assert sentiment_pipeline is not None
        assert category_pipeline is not None

        try:
            sentiment_result = sentiment_pipeline(
                normalized_text,
                truncation=True,
                max_length=MAX_TOKENS,
            )[0]

            category_text = self._truncate_text(
                normalized_text, category_pipeline.tokenizer
            )
            category_result = category_pipeline(
                category_text,
                candidate_labels=list(CATEGORY_LABELS),
                multi_label=False,
            )
        except Exception as exc:
            logger.exception("Failed to analyze feedback text.")
            raise RuntimeError("Failed to analyze feedback text.") from exc

        return AnalysisResult(
            sentiment=str(sentiment_result["label"]),
            sentiment_score=float(sentiment_result["score"]),
            category=str(category_result["labels"][0]),
            category_score=float(category_result["scores"][0]),
        )


ml_service = MLService()


def analyze_text(text: str) -> AnalysisResult:
    """Analyze text using the shared model singleton."""
    return ml_service.analyze_text(text)
