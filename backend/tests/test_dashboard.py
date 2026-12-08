import unittest

from fastapi.testclient import TestClient
from backend.app import app
from backend.metrics import Sale, totals


class DashboardTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_basic_margin(self):
        result = totals([Sale("2026-06", "Sample", 1, 1000, 600)])
        self.assertEqual(result["contribution"], 400)
        self.assertEqual(result["margin_pct"], 40)

    def test_margin_uses_weighted_totals(self):
        rows = (s for s in (Sale("2026-06", "A", 1, 1000, 600),
                           Sale("2026-06", "B", 1, 200, 160)))
        result = totals(rows)
        self.assertEqual(result["units"], 2)
        self.assertEqual(result["margin_pct"], 36.67)

    def test_zero_revenue_has_no_percentage(self):
        self.assertIsNone(totals([])["margin_pct"])

    def test_default_period_exposes_revenue_growth_and_margin_decline(self):
        response = self.client.get("/api/dashboard")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["month"], "2026-06")
        self.assertGreater(body["totals"]["revenue"], body["previous"]["revenue"])
        self.assertLess(body["totals"]["margin_pct"], body["previous"]["margin_pct"])
        self.assertEqual(sum(p["revenue"] for p in body["products"]), body["totals"]["revenue"])
        self.assertEqual(body["trend"][-1]["month"], body["month"])
        self.assertEqual(min(body["products"], key=lambda row: row["margin_change_pp"])["name"],
                         "Commuter Kit")

    def test_first_month_has_no_previous_or_future_data(self):
        body = self.client.get("/api/dashboard?month=2026-01").json()
        self.assertIsNone(body["previous"])
        self.assertEqual(len(body["trend"]), 1)

    def test_unknown_period_returns_404(self):
        self.assertEqual(self.client.get("/api/dashboard?month=2029-01").status_code, 404)
