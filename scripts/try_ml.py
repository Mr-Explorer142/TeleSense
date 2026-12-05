import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.services.ml import ml_service  # noqa: E402

SAMPLES = (
    "Calls keep dropping at home and I have no mobile signal in my neighborhood.",
    "My internet speed is much slower than the plan I pay for.",
    "The app crashes every time I try to view my current data balance.",
)


def main() -> None:
    print("Loading TeleSense models on CPU (first run downloads them)...")
    ml_service.load_models()
    print("Models loaded.\n")

    for index, complaint in enumerate(SAMPLES, start=1):
        result = ml_service.analyze_text(complaint)
        print(f"[{index}] {complaint}")
        print(
            f"    Sentiment: {result.sentiment} "
            f"(score: {result.sentiment_score:.4f})"
        )
        print(
            f"    Category:  {result.category} "
            f"(score: {result.category_score:.4f})"
        )
        print()


if __name__ == "__main__":
    main()
