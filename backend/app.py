from fastapi import FastAPI, HTTPException

from .metrics import dashboard, load_sales

app = FastAPI(title="MarginLens API", version="0.1.0")
SALES = load_sales()
MONTHS = sorted({sale.month for sale in SALES})


@app.get("/api/dashboard")
def get_dashboard(month: str | None = None):
    selected = MONTHS[-1] if month is None else month
    if selected not in MONTHS:
        raise HTTPException(status_code=404, detail="No sample data for this month.")
    return dashboard(SALES, selected)
