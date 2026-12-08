# MarginLens

A small retail dashboard for answering a practical question: **why can sales rise while the contribution margin rate falls?**

June is the demo month. Sales grow compared with May, but the margin rate falls. Use the product table to see that Commuter Kit has the largest drop in product margin rate while accounting for a substantial share of revenue.

![MarginLens dashboard showing revenue up and margin rate down](docs/dashboard.webp)

## What it does

- Compare revenue, contribution and margin rate against the prior available month.
- View the trend and sort products by revenue, margin rate or margin change.
- Explore six months of synthetic sales in NOK. No live company or customer data is used.

## Run locally

Requires Python 3.12+ and Node.js 22.12+.

From the repo root, start the API:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.app:app --reload
```

In another terminal, start the React and TypeScript frontend:

```sh
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. The Vite dev server forwards API requests to FastAPI on port 8000. Interactive API docs are at http://localhost:8000/docs.

## Data and calculations

The API reads [synthetic monthly product sales](backend/sales.csv) from CSV. Revenue is units × selling price. Contribution is revenue minus variable costs. The overall margin rate is **total contribution divided by total revenue**, not an average of product percentages. Changes in margin rate are shown in percentage points; a period with no revenue has no margin rate. This dashboard does not calculate net profit or perform a full price–volume–mix decomposition.

## Checks

```sh
python -m unittest discover -s backend/tests -v
cd frontend && npm run build
```
