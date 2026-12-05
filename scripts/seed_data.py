import random
import sys
from datetime import datetime, timedelta
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from sqlalchemy import func, select  # noqa: E402

from app.database import SessionLocal  # noqa: E402
from app.models import Feedback  # noqa: E402
from app.services.ml import ml_service  # noqa: E402

RANDOM_SEED = 20261205
TOTAL_PER_CATEGORY = 25
NEGATIVE_PER_CATEGORY = 13

NEGATIVE_CLOSERS = (
    "It has been happening for several days.",
    "I am very disappointed with this experience.",
    "This needs to be fixed as soon as possible.",
    "The problem happens every day.",
    "Nothing has changed so far.",
)
POSITIVE_CLOSERS = (
    "Overall I am very satisfied.",
    "This has been a consistently good experience.",
    "Keep up the good work.",
    "I would happily recommend it to others.",
    "Thank you for the reliable service.",
)

CATEGORY_TEMPLATES: dict[str, dict[str, tuple[str, ...]]] = {
    "network coverage": {
        "negative": (
            "I keep losing mobile signal at home and calls drop constantly.",
            "Coverage in my neighborhood is terrible, especially indoors.",
            "I cannot make or receive calls when I am at the office.",
            "The mobile network disappears every evening and data stops working.",
            "There is no stable signal on my daily train commute.",
        ),
        "positive": (
            "The mobile coverage in my area has improved a lot recently.",
            "I get a strong signal almost everywhere I travel now.",
            "Calls are clear and I rarely experience dropped connections.",
            "The network coverage at my workplace is excellent.",
            "I have reliable mobile signal even in rural areas.",
        ),
    },
    "internet speed": {
        "negative": (
            "My internet speed is much slower than the plan I pay for.",
            "The connection drops every few minutes and streaming keeps buffering.",
            "Upload speeds are terrible when I work from home.",
            "My broadband becomes unusably slow during the evening.",
            "The internet disconnects constantly and I cannot join video calls.",
        ),
        "positive": (
            "My internet speed is fast and consistent throughout the day.",
            "Streaming and video calls work smoothly with this connection.",
            "The broadband has been reliable since I upgraded my plan.",
            "Download speeds are excellent, even during peak hours.",
            "I am happy with the stable internet connection at home.",
        ),
    },
    "billing and recharge": {
        "negative": (
            "I was charged twice for the same monthly bill.",
            "My recharge failed but the money was still deducted.",
            "The bill is higher than the price I was promised.",
            "I was charged for a service I never activated.",
            "My payment was declined twice and the balance was still taken.",
        ),
        "positive": (
            "The monthly bill is clear and matches my plan exactly.",
            "Recharging my account was quick and the balance appeared immediately.",
            "I received a fair refund after a billing mistake was corrected.",
            "The new billing statement is easy to understand.",
            "My automatic payment works perfectly every month.",
        ),
    },
    "customer service": {
        "negative": (
            "Customer support kept me on hold for more than an hour.",
            "The support agent did not understand my problem and disconnected the call.",
            "I have contacted customer service three times without a solution.",
            "The chat support stopped responding and never followed up.",
            "Nobody from customer service has replied to my complaint.",
        ),
        "positive": (
            "The customer service agent resolved my issue quickly and politely.",
            "Support answered my call within a few minutes and helped immediately.",
            "The chat team was friendly and fixed my problem on the first try.",
            "I received excellent help from customer service yesterday.",
            "The support representative explained everything clearly and followed up.",
        ),
    },
    "packages and offers": {
        "negative": (
            "My package offers too little data for the price I pay.",
            "The advertised unlimited plan has hidden limits and extra charges.",
            "The package I bought does not include the features that were promised.",
            "There are better offers available and this plan feels overpriced.",
            "My plan was changed without notice and now costs more.",
        ),
        "positive": (
            "The package is excellent value and includes all the data I need.",
            "My new plan offers great features for a very reasonable price.",
            "The unlimited package has been perfect for my family.",
            "I upgraded to a better offer and the price is very fair.",
            "The plan is flexible and fits my monthly usage perfectly.",
        ),
    },
    "app issues": {
        "negative": (
            "The app crashes every time I try to view my data balance.",
            "I cannot log in to the mobile app after the latest update.",
            "The app freezes when I try to recharge my account.",
            "My usage information in the app is always out of date.",
            "The app logs me out repeatedly and loses my settings.",
        ),
        "positive": (
            "The app is easy to use and shows my balance clearly.",
            "The latest app update made everything faster and smoother.",
            "I can recharge and check my usage in just a few taps.",
            "The mobile app has a clean design and works reliably.",
            "I like the new usage dashboard in the app.",
        ),
    },
}


def _generate_samples(
    rng: random.Random,
) -> list[tuple[str, str, datetime]]:
    now = datetime.now()
    samples: list[tuple[str, str, datetime]] = []

    for category, templates in CATEGORY_TEMPLATES.items():
        negative_combinations = [
            (template, closer)
            for template in templates["negative"]
            for closer in NEGATIVE_CLOSERS
        ]
        positive_combinations = [
            (template, closer)
            for template in templates["positive"]
            for closer in POSITIVE_CLOSERS
        ]

        selected = rng.sample(
            negative_combinations, NEGATIVE_PER_CATEGORY
        ) + rng.sample(
            positive_combinations,
            TOTAL_PER_CATEGORY - NEGATIVE_PER_CATEGORY,
        )
        rng.shuffle(selected)

        for template, closer in selected:
            text = f"{template} {closer}"
            created_at = now - timedelta(
                seconds=rng.randint(0, 30 * 24 * 60 * 60)
            )
            samples.append((category, text, created_at))

    rng.shuffle(samples)
    return samples


def main() -> None:
    print("=" * 72)
    print("SYNTHETIC SAMPLE DATA")
    print(
        "This script generates fake English telecom feedback for TeleSense "
        "testing only."
    )
    print("=" * 72)

    rng = random.Random(RANDOM_SEED)
    samples = _generate_samples(rng)
    print(
        f"Generated {len(samples)} samples across "
        f"{len(CATEGORY_TEMPLATES)} telecom categories."
    )

    print("Loading ML models...")
    ml_service.load_models()
    print("Models loaded. Analyzing synthetic feedback...")

    session = SessionLocal()
    try:
        feedback_rows: list[Feedback] = []

        for index, (_, text, created_at) in enumerate(samples, start=1):
            analysis = ml_service.analyze_text(text)
            feedback_rows.append(
                Feedback(
                    text=text,
                    sentiment=analysis.sentiment,
                    sentiment_score=analysis.sentiment_score,
                    category=analysis.category,
                    category_score=analysis.category_score,
                    created_at=created_at,
                )
            )

            if index % 25 == 0 or index == len(samples):
                print(
                    f"Analyzed {index}/{len(samples)} synthetic samples...",
                    flush=True,
                )

        session.add_all(feedback_rows)
        session.commit()

        total_in_database = (
            session.scalar(select(func.count(Feedback.id))) or 0
        )

        print("-" * 72)
        print(f"Inserted {len(feedback_rows)} synthetic feedback records.")
        print(f"Total feedback records now in the database: {total_in_database}")
        print(
            "NOTE: Every record inserted by this script is synthetic sample "
            "data, not real customer feedback."
        )
        print("=" * 72)
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


if __name__ == "__main__":
    main()
