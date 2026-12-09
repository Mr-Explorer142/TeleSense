# TeleSense

TeleSense is a telecom customer feedback analyzer. It accepts customer complaints and reviews, classifies their **sentiment** and **complaint category**, stores them in MySQL, and exposes analytics for monitoring feedback volume and negativity over time.

The goal is to help a telecom team answer questions such as:

- Are customers mostly positive or negative?
- Which categories (coverage, speed, billing, support, packages, app) generate the most complaints?
- Which categories have the highest negative rate?
- How does feedback volume and negativity trend day by day?

## Features

- **Analyze a single feedback item** — sentiment plus complaint category, saved to the database.
- **CSV batch upload** — analyze up to 500 rows per file, validate the `text` column, skip empty/invalid rows, and report what was skipped.
- **Paginated feedback listing** — filter by category, sentiment, and date range; newest first.
- **Analytics summary** — total count, sentiment split with percentages, category counts, negative rate per category, and the top complaint category.
- **Analytics trends** — daily feedback counts and daily negative rate with optional date range.
- **React dashboard** — interactive pages for analytics charts, single-item analysis, and feedback browsing with filters and CSV upload.
- **Dark mode** — sun/moon theme toggle in the navbar, persisted in `localStorage`, and initialized from the operating system preference.
- **Synthetic seed script** — generates realistic sample telecom feedback for demos and testing.
- **Database-backed health check**.
- **Automated tests** — fast, no MySQL or model downloads required.

## Screenshots

### Dashboard

<img width="980" height="903" alt="Screenshot 2026-12-07 212157" src="https://github.com/user-attachments/assets/6855b669-caf9-4234-a2b5-c4bda53fbf61" />


### Analyze

<img width="1515" height="765" alt="Screenshot 2026-12-07 212533" src="https://github.com/user-attachments/assets/df2380d1-64ac-4c16-a29c-ce86bf56b846" />


### Feedback

<img width="1329" height="901" alt="Screenshot 2026-12-07 212610" src="https://github.com/user-attachments/assets/f136c572-d0e5-40f9-b8e3-00fac0d3b71c" />


## Tech Stack

| Layer | Technology |
| --- | --- |
| API | FastAPI, Uvicorn |
| Frontend | React 19, Vite, Tailwind CSS, Recharts, Axios, React Router |
| Language | Python 3.11+, JavaScript |
| Database | MySQL 8 (via SQLAlchemy + PyMySQL) |
| Analytics | pandas |
| ML | Hugging Face Transformers, PyTorch (CPU) |
| Config | pydantic-settings, `.env` |
| Tests | pytest, FastAPI TestClient, in-memory SQLite |

## Project Layout

```
app/
  config.py            # Settings loaded from environment / .env
  database.py          # SQLAlchemy engine, session, Base, get_db
  models.py            # Feedback table
  schemas.py           # Pydantic request/response models
  main.py              # FastAPI app, lifespan, health endpoint
  routers/
    feedback.py        # analyze, batch upload, list
    analytics.py       # summary and trends
  services/
    ml.py              # model singleton and analysis
    analytics.py       # pandas aggregations
scripts/
  try_ml.py            # quick ML sanity check
  seed_data.py         # synthetic sample data seeder
tests/                 # pytest suite
frontend/              # React dashboard (Vite)
  src/
    pages/             # Dashboard, Analyze, Feedback
    components/        # Navbar, theme toggle, cards, states, icons
    services/api.js    # Axios layer for every backend endpoint
    theme.jsx          # Light/dark theme provider with persistence
```

## Setup

### 1. Install and start MySQL

Install MySQL 8 and make sure the server is running on `localhost:3306`.

Create the database:

```sql
CREATE DATABASE telesense CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

The application creates the `feedback` table and its indexes on startup.

### 2. Configure environment variables

Copy `.env.example` to `.env` and set your real credentials:

**Windows (PowerShell):**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

Edit `.env`:

```dotenv
DATABASE_URL=mysql+pymysql://root:your_password@localhost:3306/telesense
```

Do not commit `.env`; it is ignored by Git.

### 3. Create the virtual environment and install dependencies

**Windows (PowerShell):**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

**macOS / Linux:**

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 4. Run the app

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Or, with the virtual environment activated:

```bash
uvicorn app.main:app --reload
```

Then open:

- API docs: <http://127.0.0.1:8000/docs>
- Health check: <http://127.0.0.1:8000/health>

The first run downloads the Hugging Face models, which can take a while depending on your connection. The models are cached locally for later runs.

## Running the Frontend

The React dashboard lives in `frontend/` and runs separately from the FastAPI backend. The Python `.venv` is not used for frontend commands.

Requirements: Node.js 20.19+ (or 22.12+) and npm.

**1. Start the backend** from the project root in one terminal:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

**2. Start the frontend** in a second terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

On macOS / Linux, copy the env file with `cp .env.example .env`.

**3. Open** <http://localhost:5173>.

The frontend reads its API base URL from `frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:8000
```

The backend allows CORS from `http://localhost:5173`, so use that address rather than `127.0.0.1` for the frontend. Restart the frontend after changing `.env`.

For a production build:

```powershell
npm run build
npm run preview
```

## Seeding Synthetic Data

To populate the database with about 150 realistic synthetic telecom complaints and reviews across all six categories:

```powershell
.\.venv\Scripts\python.exe scripts\seed_data.py
```

The script prints a clear notice that the generated data is synthetic before inserting anything. It assigns random `created_at` timestamps over the last 30 days and runs every sample through the real ML service.

> **Note:** All seeded records are synthetic sample data for demonstration and testing only. They are not real customer feedback.

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Check API and database health |
| `POST` | `/feedback/analyze` | Analyze and save one feedback item |
| `POST` | `/feedback/batch` | Analyze and save feedback from a CSV upload |
| `GET` | `/feedback` | List feedback with pagination and filters |
| `GET` | `/analytics/summary` | Overall sentiment/category summary |
| `GET` | `/analytics/trends` | Daily counts and negative rate, optional date range |

Interactive documentation with request/response schemas is available at `/docs`.

## Example Requests

The examples below assume the app is running at `http://127.0.0.1:8000`.

### Health check

```bash
curl http://127.0.0.1:8000/health
```

```json
{"status": "ok", "database": "ok"}
```

### Analyze one feedback item

```bash
curl -X POST http://127.0.0.1:8000/feedback/analyze \
  -H "Content-Type: application/json" \
  -d "{\"text\":\"The mobile signal keeps dropping at home and calls fail constantly.\"}"
```

`201 Created`:

```json
{
  "id": 1,
  "text": "The mobile signal keeps dropping at home and calls fail constantly.",
  "sentiment": "NEGATIVE",
  "sentiment_score": 0.999782,
  "category": "network coverage",
  "category_score": 0.875671,
  "created_at": "2026-12-05T18:22:37"
}
```

### Batch upload a CSV

The file must have a `text` column and a `.csv` extension. At most 500 data rows are allowed.

`feedback.csv`:

```csv
text
My internet speed is much slower than the plan I pay for.
The app crashes every time I try to view my data balance.
The customer service team resolved my issue quickly.
```

```bash
curl -X POST http://127.0.0.1:8000/feedback/batch \
  -F "file=@feedback.csv;type=text/csv"
```

```json
{
  "total_rows": 3,
  "saved": 3,
  "skipped": 0,
  "skipped_rows": [],
  "summary": {
    "sentiment_counts": {"NEGATIVE": 2, "POSITIVE": 1},
    "category_counts": {
      "internet speed": 1,
      "app issues": 1,
      "customer service": 1
    }
  }
}
```

If some rows are empty or outside the 5–2000 character limit, they are skipped and listed:

```json
{
  "total_rows": 5,
  "saved": 3,
  "skipped": 2,
  "skipped_rows": [
    {"row": 5, "reason": "empty text"},
    {"row": 6, "reason": "text must be between 5 and 2000 characters"}
  ],
  "summary": {
    "sentiment_counts": {"NEGATIVE": 3},
    "category_counts": {"internet speed": 1, "app issues": 1, "customer service": 1}
  }
}
```

### List feedback

```bash
curl "http://127.0.0.1:8000/feedback?page=1&page_size=2"
```

```json
{
  "items": [
    {
      "id": 4,
      "text": "The customer service team resolved my issue quickly.",
      "sentiment": "NEGATIVE",
      "sentiment_score": 0.837792,
      "category": "customer service",
      "category_score": 0.917407,
      "created_at": "2026-12-05T18:22:58"
    },
    {
      "id": 3,
      "text": "The app crashes every time I try to view my data balance.",
      "sentiment": "NEGATIVE",
      "sentiment_score": 0.9997,
      "category": "app issues",
      "category_score": 0.924681,
      "created_at": "2026-12-05T18:22:58"
    }
  ],
  "total": 4,
  "page": 1,
  "page_size": 2,
  "pages": 2
}
```

Filters can be combined:

```bash
curl "http://127.0.0.1:8000/feedback?category=network%20coverage&sentiment=NEGATIVE&date_from=2026-12-01&date_to=2026-12-05"
```

- `page` (default `1`)
- `page_size` (default `20`, max `100`)
- `category`
- `sentiment` (`POSITIVE` or `NEGATIVE`)
- `date_from`, `date_to` (inclusive calendar dates)

### Analytics summary

```bash
curl http://127.0.0.1:8000/analytics/summary
```

```json
{
  "total_feedback": 155,
  "sentiment_split": [
    {"sentiment": "NEGATIVE", "count": 82, "percentage": 52.9},
    {"sentiment": "POSITIVE", "count": 73, "percentage": 47.1}
  ],
  "category_counts": [
    {"category": "customer service", "count": 64},
    {"category": "network coverage", "count": 30},
    {"category": "app issues", "count": 26},
    {"category": "packages and offers", "count": 15},
    {"category": "internet speed", "count": 14},
    {"category": "billing and recharge", "count": 6}
  ],
  "negative_rate_by_category": [
    {"category": "app issues", "total_count": 26, "negative_count": 22, "negative_rate": 84.62},
    {"category": "internet speed", "total_count": 14, "negative_count": 9, "negative_rate": 64.29},
    {"category": "packages and offers", "total_count": 15, "negative_count": 9, "negative_rate": 60.0},
    {"category": "network coverage", "total_count": 30, "negative_count": 14, "negative_rate": 46.67},
    {"category": "customer service", "total_count": 64, "negative_count": 26, "negative_rate": 40.62},
    {"category": "billing and recharge", "total_count": 6, "negative_count": 2, "negative_rate": 33.33}
  ],
  "top_complaint_category": "customer service"
}
```

When the database is empty, the summary returns:

```json
{
  "total_feedback": 0,
  "sentiment_split": [],
  "category_counts": [],
  "negative_rate_by_category": [],
  "top_complaint_category": null
}
```

### Analytics trends

```bash
curl "http://127.0.0.1:8000/analytics/trends?date_from=2026-11-29&date_to=2026-12-05"
```

```json
{
  "points": [
    {"date": "2026-11-29", "total_count": 4, "negative_count": 0, "negative_rate": 0.0},
    {"date": "2026-11-30", "total_count": 8, "negative_count": 5, "negative_rate": 62.5},
    {"date": "2026-12-01", "total_count": 8, "negative_count": 6, "negative_rate": 75.0},
    {"date": "2026-12-02", "total_count": 6, "negative_count": 4, "negative_rate": 66.67},
    {"date": "2026-12-03", "total_count": 4, "negative_count": 4, "negative_rate": 100.0},
    {"date": "2026-12-04", "total_count": 4, "negative_count": 3, "negative_rate": 75.0},
    {"date": "2026-12-05", "total_count": 8, "negative_count": 6, "negative_rate": 75.0}
  ]
}
```

Days with no feedback are omitted. An empty range returns `{"points": []}`.

## How the Models Work

TeleSense uses two Hugging Face pipelines on CPU:

1. **Sentiment analysis** — `distilbert-base-uncased-finetuned-sst-2-english`
   - Returns `POSITIVE` or `NEGATIVE` with a confidence score.
2. **Category classification** — zero-shot classification with `valhalla/distilbart-mnli-12-1`
   - Chooses the best matching label from:
     - `network coverage`
     - `internet speed`
     - `billing and recharge`
     - `customer service`
     - `packages and offers`
     - `app issues`

Both pipelines are created once during FastAPI startup and stored in an `MLService` singleton. Requests reuse the loaded models instead of reloading them. Input is truncated to 512 tokens before inference. There is no GPU requirement; inference runs on CPU.

## Running the Tests

```powershell
# Windows
.\.venv\Scripts\python.exe -m pytest -q

# macOS / Linux
.venv/bin/python -m pytest -q
```

The test suite:

- overrides the database dependency with an **in-memory SQLite** database, so **MySQL does not need to be running**;
- mocks the ML service, so tests are fast and **do not download models**;
- covers health, analyze, batch upload, listing filters, analytics, and empty-database cases.

## Limitations

- **English only.** The models and prompts are tuned for English text.
- **CPU inference.** No GPU is used; batch analysis is slower for large files.
- **First run downloads models.** Initial startup needs network access to Hugging Face unless the models are already cached.
- **Tests use SQLite while the app uses MySQL.** SQLite behavior differs slightly (for example, date functions and type affinity), so tests do not replace a MySQL smoke test.
- **Synthetic seed data is not real feedback.** Use it only for demos and testing.
