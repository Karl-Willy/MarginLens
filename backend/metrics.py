import csv
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Sale:
    month: str
    product: str
    units: int
    unit_price: int
    unit_variable_cost: int


def load_sales():
    path = Path(__file__).with_name("sales.csv")
    with path.open(encoding="utf-8", newline="") as file:
        return tuple(
            Sale(row["month"], row["product"], int(row["units"]),
                 int(row["unit_price"]), int(row["unit_variable_cost"]))
            for row in csv.DictReader(file)
        )


def totals(sales):
    sales = tuple(sales)
    revenue = sum(s.units * s.unit_price for s in sales)
    variable_cost = sum(s.units * s.unit_variable_cost for s in sales)
    contribution = revenue - variable_cost
    return {
        "revenue": revenue, "variable_cost": variable_cost, "contribution": contribution,
        "margin_pct": round(100 * contribution / revenue, 2) if revenue else None,
        "units": sum(s.units for s in sales),
    }


def dashboard(sales, month):
    grouped = defaultdict(list)
    by_month = defaultdict(list)
    for sale in sales:
        by_month[sale.month].append(sale)
        if sale.month == month:
            grouped[sale.product].append(sale)
    months = sorted(by_month)
    current = by_month[month]
    prior_month = months[months.index(month) - 1] if months.index(month) else None
    prior = by_month[prior_month] if prior_month else []
    current_total = totals(current)
    products = []
    for name in sorted(grouped):
        row = totals(grouped[name])
        previous = totals(s for s in prior if s.product == name)
        before, after = previous["margin_pct"], row["margin_pct"]
        products.append({
            "name": name, **row,
            "revenue_share_pct": round(100 * row["revenue"] / current_total["revenue"], 2)
            if current_total["revenue"] else None,
            "margin_change_pp": round(after - before, 2)
            if before is not None and after is not None else None,
        })
    return {
        "month": month, "months": months, "totals": current_total,
        "previous_month": prior_month, "previous": totals(prior) if prior_month else None,
        "trend": [{"month": m, **totals(by_month[m])} for m in months if m <= month][-6:],
        "products": products,
    }
