"""SVS Finance backend API tests (pytest)."""
import os
import re
from datetime import date, datetime, timedelta

import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://mobile-app-hub-1144.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


# ---------- PIN ----------
class TestPin:
    def test_pin_is_set(self, s):
        r = s.get(f"{API}/pin")
        assert r.status_code == 200
        assert r.json()["isSet"] is True

    def test_pin_verify_correct(self, s):
        r = s.post(f"{API}/pin/verify", json={"pin": "1234"})
        assert r.status_code == 200
        assert r.json()["ok"] is True

    def test_pin_verify_wrong(self, s):
        r = s.post(f"{API}/pin/verify", json={"pin": "9999"})
        assert r.status_code == 200
        assert r.json()["ok"] is False

    def test_pin_set_short_rejected(self, s):
        r = s.post(f"{API}/pin", json={"pin": "12"})
        assert r.status_code == 400

    def test_pin_set_long_rejected(self, s):
        r = s.post(f"{API}/pin", json={"pin": "1234567"})
        assert r.status_code == 400

    def test_pin_set_nondigit_rejected(self, s):
        r = s.post(f"{API}/pin", json={"pin": "abcd"})
        assert r.status_code == 400

    def test_pin_set_valid_then_restore(self, s):
        # set to a new value and back to 1234 (idempotent restore)
        assert s.post(f"{API}/pin", json={"pin": "5678"}).status_code == 200
        assert s.post(f"{API}/pin/verify", json={"pin": "5678"}).json()["ok"] is True
        assert s.post(f"{API}/pin", json={"pin": "1234"}).status_code == 200
        assert s.post(f"{API}/pin/verify", json={"pin": "1234"}).json()["ok"] is True


# ---------- Calc ----------
class TestCalc:
    def test_calc_50k_2pct_monthly_12(self, s):
        r = s.post(f"{API}/calc", json={"principal": 50000, "interest": 2, "instcount": 12})
        assert r.status_code == 200
        data = r.json()
        assert data["total_interest"] == 12000.0
        assert data["total_payable"] == 62000.0
        assert data["per_installment"] == 5166.67


# ---------- Dashboard ----------
class TestDashboard:
    def test_dashboard_totals(self, s):
        r = s.get(f"{API}/dashboard")
        assert r.status_code == 200
        d = r.json()
        assert d["total_lent"] == 127000.0
        assert d["collected"] == 98747.0
        assert d["outstanding"] == 66153.0
        assert d["counts"]["total"] == 3


# ---------- Loans list & filters ----------
class TestLoansList:
    def test_list_all(self, s):
        r = s.get(f"{API}/loans", params={"status": "all"})
        assert r.status_code == 200
        assert len(r.json()) >= 3

    def test_filter_paid(self, s):
        r = s.get(f"{API}/loans", params={"status": "paid"})
        assert r.status_code == 200
        assert all(x["effective_status"] == "paid" for x in r.json())

    def test_filter_overdue(self, s):
        r = s.get(f"{API}/loans", params={"status": "overdue"})
        assert r.status_code == 200
        assert all(x["effective_status"] == "overdue" for x in r.json())

    def test_search_by_name(self, s):
        r = s.get(f"{API}/loans", params={"q": "Karthik"})
        assert r.status_code == 200
        assert any("Karthik" in x["name"] for x in r.json())


# ---------- Loan CRUD lifecycle (Create/Read/Update/Delete + cascade payments) ----------
class TestLoanLifecycle:
    created_id = None

    def test_1_create_loan(self, s):
        payload = {
            "name": "TEST_Anand",
            "purpose": "TEST_Vehicle",
            "phone": "+911111111111",
            "loandate": date.today().isoformat(),
            "principal": 50000,
            "interest": 2,
            "insttype": "monthly",
            "instcount": 12,
            "status": "due",
        }
        r = s.post(f"{API}/loans", json=payload)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["total_interest"] == 12000.0
        assert d["total_payable"] == 62000.0
        assert d["per_installment"] == 5166.67
        assert d["balance"] == 62000.0
        assert d["effective_status"] == "due"
        TestLoanLifecycle.created_id = d["id"]

    def test_2_get_loan(self, s):
        r = s.get(f"{API}/loans/{TestLoanLifecycle.created_id}")
        assert r.status_code == 200
        assert r.json()["name"] == "TEST_Anand"

    def test_3_update_loan(self, s):
        payload = {
            "name": "TEST_Anand_Updated",
            "purpose": "TEST_Vehicle",
            "phone": "+911111111111",
            "loandate": date.today().isoformat(),
            "principal": 10000,
            "interest": 3,
            "insttype": "monthly",
            "instcount": 5,
            "status": "due",
        }
        r = s.put(f"{API}/loans/{TestLoanLifecycle.created_id}", json=payload)
        assert r.status_code == 200
        d = r.json()
        # 10000 * 3% * 5 = 1500 interest; total 11500; per = 2300
        assert d["total_interest"] == 1500.0
        assert d["total_payable"] == 11500.0
        assert d["per_installment"] == 2300.0
        assert d["name"] == "TEST_Anand_Updated"

    def test_4_payment_regular_updates_loan(self, s):
        r = s.post(f"{API}/payments", json={
            "entryId": TestLoanLifecycle.created_id,
            "amount": 2300,
            "date": date.today().isoformat(),
            "mode": "Cash",
            "type": "regular",
        })
        assert r.status_code == 200
        p = r.json()
        assert p["instLabel"] == "Installment #1"
        # verify loan updated
        loan = s.get(f"{API}/loans/{TestLoanLifecycle.created_id}").json()
        assert loan["paid"] == 2300.0
        assert loan["instpaid"] == 1
        assert loan["balance"] == 9200.0

    def test_5_payment_penalty_no_balance_change(self, s):
        loan_before = s.get(f"{API}/loans/{TestLoanLifecycle.created_id}").json()
        r = s.post(f"{API}/payments", json={
            "entryId": TestLoanLifecycle.created_id,
            "amount": 500,
            "date": date.today().isoformat(),
            "mode": "Cash",
            "type": "penalty",
        })
        assert r.status_code == 200
        assert r.json()["instLabel"] == "Penalty"
        loan_after = s.get(f"{API}/loans/{TestLoanLifecycle.created_id}").json()
        assert loan_after["paid"] == loan_before["paid"]
        assert loan_after["balance"] == loan_before["balance"]

    def test_6_payment_preclosure_marks_paid(self, s):
        r = s.post(f"{API}/payments", json={
            "entryId": TestLoanLifecycle.created_id,
            "amount": 9200,
            "date": date.today().isoformat(),
            "mode": "GPay",
            "type": "preclosure",
        })
        assert r.status_code == 200
        assert r.json()["instLabel"] == "Pre-closure"
        loan = s.get(f"{API}/loans/{TestLoanLifecycle.created_id}").json()
        assert loan["balance"] == 0.0
        assert loan["effective_status"] == "paid"

    def test_7_delete_payment_reverses_balance(self, s):
        # find latest preclosure payment
        pays = s.get(f"{API}/payments", params={"loan_id": TestLoanLifecycle.created_id}).json()
        preclos = [p for p in pays if p["type"] == "preclosure"][0]
        r = s.delete(f"{API}/payments/{preclos['id']}")
        assert r.status_code == 200
        loan = s.get(f"{API}/loans/{TestLoanLifecycle.created_id}").json()
        # balance restored (was 9200 before preclosure)
        assert loan["balance"] == 9200.0
        assert loan["effective_status"] != "paid"

    def test_8_installments_schedule(self, s):
        r = s.get(f"{API}/loans/{TestLoanLifecycle.created_id}/installments")
        assert r.status_code == 200
        items = r.json()["items"]
        assert len(items) == 5
        # monthly: n=1 due should be loandate + 1 month
        loandate = date.today()
        expected_month = ((loandate.month - 1 + 1) % 12) + 1
        assert items[0]["due_date"].endswith(f"-{expected_month:02d}-{min(loandate.day, 28):02d}") or \
               datetime.strptime(items[0]["due_date"], "%Y-%m-%d").date().month == expected_month
        # inst 1 marked paid
        assert items[0]["status"] == "paid"

    def test_9_delete_loan_cascades_payments(self, s):
        lid = TestLoanLifecycle.created_id
        r = s.delete(f"{API}/loans/{lid}")
        assert r.status_code == 200
        # loan gone
        assert s.get(f"{API}/loans/{lid}").status_code == 404
        # payments gone
        pays = s.get(f"{API}/payments", params={"loan_id": lid}).json()
        assert pays == []


# ---------- Weekly installments date math ----------
class TestWeeklyInstallments:
    def test_weekly_dates(self, s):
        payload = {
            "name": "TEST_Weekly",
            "purpose": "",
            "phone": "",
            "loandate": "2025-01-01",
            "principal": 10000,
            "interest": 1,
            "insttype": "weekly",
            "instcount": 4,
            "status": "due",
        }
        r = s.post(f"{API}/loans", json=payload)
        assert r.status_code == 200
        lid = r.json()["id"]
        try:
            items = s.get(f"{API}/loans/{lid}/installments").json()["items"]
            base = date(2025, 1, 1)
            for i, it in enumerate(items, start=1):
                assert it["due_date"] == (base + timedelta(days=7 * i)).isoformat()
        finally:
            s.delete(f"{API}/loans/{lid}")


# ---------- Contact today ----------
class TestContactToday:
    def test_contact_today_has_overdue(self, s):
        r = s.get(f"{API}/contact-today")
        assert r.status_code == 200
        data = r.json()
        assert "items" in data
        # Should contain Karthik and Murugan (both overdue per seed)
        names = [x["loan"]["name"] for x in data["items"]]
        assert any("Karthik" in n for n in names)
        # Every item has installment_no and days_overdue
        for it in data["items"]:
            assert "installment_no" in it
            assert "days_overdue" in it


# ---------- Monthly report ----------
class TestReport:
    def test_report_current_month(self, s):
        m = date.today().strftime("%Y-%m")
        r = s.get(f"{API}/report", params={"month": m})
        assert r.status_code == 200
        d = r.json()
        for k in ("total_collected", "expected", "who_due", "who_paid_count", "payments"):
            assert k in d
