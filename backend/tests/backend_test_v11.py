"""SVS Finance v1.1 backend tests: auth, RBAC, charts, backup, and unchanged loan math."""
import os
from datetime import date

import pytest
import requests

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"


# ---------- Session fixtures ----------
@pytest.fixture(scope="session")
def owner_token():
    r = requests.post(f"{API}/auth/login", json={"username": "svs", "password": "1234"})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def collector_token(owner_token):
    """Ensure a 'ravi' collector exists and return their token."""
    ho = {"Authorization": f"Bearer {owner_token}"}
    # Try create; if 400 (already exists) is fine
    r = requests.post(f"{API}/auth/users", json={"username": "ravi", "password": "ravi123"}, headers=ho)
    assert r.status_code in (200, 400), r.text
    r = requests.post(f"{API}/auth/login", json={"username": "ravi", "password": "ravi123"})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def _h(tok):
    return {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"}


# ---------- Auth: setup-state / setup-owner / login / me ----------
class TestAuthBasics:
    def test_setup_state_has_owner(self):
        r = requests.get(f"{API}/auth/setup-state")
        assert r.status_code == 200
        assert r.json()["hasOwner"] is True

    def test_setup_owner_rejects_when_exists(self):
        r = requests.post(f"{API}/auth/setup-owner", json={"username": "svs", "password": "1234"})
        assert r.status_code == 400

    def test_login_wrong_password(self):
        r = requests.post(f"{API}/auth/login", json={"username": "svs", "password": "wrong"})
        assert r.status_code == 401

    def test_login_success(self, owner_token):
        assert isinstance(owner_token, str) and len(owner_token) > 20

    def test_me_with_token(self, owner_token):
        r = requests.get(f"{API}/auth/me", headers=_h(owner_token))
        assert r.status_code == 200
        d = r.json()
        assert d["username"] == "svs"
        assert d["role"] == "owner"

    def test_me_without_token(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401


# ---------- Auth: user management ----------
class TestUserManagement:
    def test_owner_creates_and_deletes_collector(self, owner_token):
        ho = _h(owner_token)
        # Create TEST_ collector
        r = requests.post(f"{API}/auth/users", json={"username": "TEST_c1", "password": "abcd1234"}, headers=ho)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["role"] == "collector"
        uid = d["id"]
        # It should appear in list
        r = requests.get(f"{API}/auth/users", headers=ho)
        assert r.status_code == 200
        assert any(u["id"] == uid for u in r.json())
        # Delete
        r = requests.delete(f"{API}/auth/users/{uid}", headers=ho)
        assert r.status_code == 200

    def test_cannot_delete_owner(self, owner_token):
        ho = _h(owner_token)
        users = requests.get(f"{API}/auth/users", headers=ho).json()
        owner = next(u for u in users if u["role"] == "owner")
        r = requests.delete(f"{API}/auth/users/{owner['id']}", headers=ho)
        assert r.status_code == 400

    def test_collector_cannot_create_user(self, collector_token):
        r = requests.post(f"{API}/auth/users", json={"username": "TEST_z", "password": "abcd1234"}, headers=_h(collector_token))
        assert r.status_code == 403


# ---------- RBAC ----------
class TestRBAC:
    def test_collector_can_list_loans(self, collector_token):
        r = requests.get(f"{API}/loans", headers=_h(collector_token))
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_collector_can_view_installments(self, collector_token):
        loans = requests.get(f"{API}/loans", headers=_h(collector_token)).json()
        assert loans, "expected seed loans present"
        lid = loans[0]["id"]
        r = requests.get(f"{API}/loans/{lid}/installments", headers=_h(collector_token))
        assert r.status_code == 200

    def test_collector_cannot_create_loan(self, collector_token):
        r = requests.post(f"{API}/loans", json={
            "name": "TEST_x", "loandate": date.today().isoformat(),
            "principal": 1000, "interest": 2, "insttype": "monthly",
            "instcount": 4, "status": "due",
        }, headers=_h(collector_token))
        assert r.status_code == 403

    def test_collector_cannot_update_or_delete_loan(self, collector_token):
        loans = requests.get(f"{API}/loans", headers=_h(collector_token)).json()
        lid = loans[0]["id"]
        r = requests.put(f"{API}/loans/{lid}", json={
            "name": loans[0]["name"], "loandate": loans[0]["loandate"],
            "principal": loans[0]["principal"], "interest": loans[0]["interest"],
            "insttype": loans[0]["insttype"], "instcount": loans[0]["instcount"],
            "status": "due",
        }, headers=_h(collector_token))
        assert r.status_code == 403
        r = requests.delete(f"{API}/loans/{lid}", headers=_h(collector_token))
        assert r.status_code == 403

    def test_collector_can_create_payment(self, owner_token, collector_token):
        # create a throwaway loan as owner, pay as collector, cleanup
        r = requests.post(f"{API}/loans", json={
            "name": "TEST_rbac_pay", "loandate": date.today().isoformat(),
            "principal": 1000, "interest": 2, "insttype": "monthly",
            "instcount": 4, "status": "due",
        }, headers=_h(owner_token))
        assert r.status_code == 200
        lid = r.json()["id"]
        try:
            r = requests.post(f"{API}/payments", json={
                "entryId": lid, "amount": 100, "date": date.today().isoformat(),
                "mode": "Cash", "type": "regular",
            }, headers=_h(collector_token))
            assert r.status_code == 200
            pid = r.json()["id"]
            # Collector cannot delete payment
            r = requests.delete(f"{API}/payments/{pid}", headers=_h(collector_token))
            assert r.status_code == 403
        finally:
            requests.delete(f"{API}/loans/{lid}", headers=_h(owner_token))

    def test_collector_forbidden_from_dashboard_report_charts_backup(self, collector_token):
        ct = _h(collector_token)
        assert requests.get(f"{API}/dashboard", headers=ct).status_code == 403
        assert requests.get(f"{API}/dashboard/charts", headers=ct).status_code == 403
        assert requests.get(f"{API}/report", params={"month": date.today().strftime("%Y-%m")}, headers=ct).status_code == 403
        assert requests.get(f"{API}/backup/export", headers=ct).status_code == 403


# ---------- Charts ----------
class TestCharts:
    def test_charts_shape(self, owner_token):
        r = requests.get(f"{API}/dashboard/charts", headers=_h(owner_token))
        assert r.status_code == 200
        d = r.json()
        assert "months" in d and len(d["months"]) == 6
        assert isinstance(d["monthly_collections"], list) and len(d["monthly_collections"]) == 6
        assert isinstance(d["overdue_trend"], list) and len(d["overdue_trend"]) == 6
        assert set(d["mode_split"].keys()) >= {"Cash", "NEFT", "GPay"}


# ---------- Backup / Import ----------
class TestBackup:
    def test_export_no_underscore_id(self, owner_token):
        r = requests.get(f"{API}/backup/export", headers=_h(owner_token))
        assert r.status_code == 200
        d = r.json()
        assert "exported_at" in d and "loans" in d and "payments" in d
        for item in d["loans"] + d["payments"]:
            assert "_id" not in item

    def test_import_idempotent_upsert(self, owner_token):
        h = _h(owner_token)
        snapshot = requests.get(f"{API}/backup/export", headers=h).json()
        n_loans = len(snapshot["loans"])
        n_pays = len(snapshot["payments"])
        # replace=true wipes + reinserts
        r = requests.post(f"{API}/backup/import", json={
            "loans": snapshot["loans"], "payments": snapshot["payments"], "replace": True,
        }, headers=h)
        assert r.status_code == 200
        after1 = requests.get(f"{API}/backup/export", headers=h).json()
        assert len(after1["loans"]) == n_loans
        assert len(after1["payments"]) == n_pays
        # replace=false is idempotent (upsert)
        r = requests.post(f"{API}/backup/import", json={
            "loans": snapshot["loans"], "payments": snapshot["payments"], "replace": False,
        }, headers=h)
        assert r.status_code == 200
        after2 = requests.get(f"{API}/backup/export", headers=h).json()
        assert len(after2["loans"]) == n_loans
        assert len(after2["payments"]) == n_pays


# ---------- Unchanged loan math ----------
class TestLoanMath:
    def test_calc_50k_2pct_monthly_12(self, owner_token):
        r = requests.post(f"{API}/calc", json={"principal": 50000, "interest": 2, "instcount": 12}, headers=_h(owner_token))
        assert r.status_code == 200
        d = r.json()
        assert d["total_interest"] == 12000.0
        assert d["total_payable"] == 62000.0
        assert d["per_installment"] == 5166.67


# ---------- Render slim-requirements regression tests ----------
class TestRenderSlimRegression:
    """Regression checks after switching Render deploy to requirements-render.txt.
    Backend must be functionally identical to iteration 2 (v1.1)."""

    def test_root_message(self):
        r = requests.get(f"{API}/")
        assert r.status_code == 200
        assert r.json() == {"message": "SVS Finance API"}

    def test_seeded_three_loans_present(self, owner_token):
        r = requests.get(f"{API}/loans", headers=_h(owner_token))
        assert r.status_code == 200
        names = sorted(l["name"] for l in r.json())
        assert names == ["Karthik V.", "Lakshmi R.", "Murugan S."], names

    def test_dashboard_exact_values(self, owner_token):
        r = requests.get(f"{API}/dashboard", headers=_h(owner_token))
        assert r.status_code == 200
        d = r.json()
        assert d["total_lent"] == 127000.0
        assert d["collected"] == 98747.0
        assert d["outstanding"] == 66153.0

    def test_charts_full_shape(self, owner_token):
        r = requests.get(f"{API}/dashboard/charts", headers=_h(owner_token))
        assert r.status_code == 200
        d = r.json()
        assert len(d["months"]) == 6
        assert len(d["monthly_collections"]) == 6
        assert len(d["overdue_trend"]) == 6
        assert set(d["mode_split"].keys()) >= {"Cash", "NEFT", "GPay"}

    def test_backup_export_no_underscore_id(self, owner_token):
        r = requests.get(f"{API}/backup/export", headers=_h(owner_token))
        assert r.status_code == 200
        d = r.json()
        assert isinstance(d["loans"], list) and len(d["loans"]) >= 3
        assert isinstance(d["payments"], list) and len(d["payments"]) >= 1
        for item in d["loans"] + d["payments"]:
            assert "_id" not in item

    def test_backup_import_replace_false_idempotent(self, owner_token):
        h = _h(owner_token)
        snap = requests.get(f"{API}/backup/export", headers=h).json()
        n_loans, n_pays = len(snap["loans"]), len(snap["payments"])
        r = requests.post(f"{API}/backup/import", json={
            "loans": snap["loans"], "payments": snap["payments"], "replace": False,
        }, headers=h)
        assert r.status_code == 200
        after = requests.get(f"{API}/backup/export", headers=h).json()
        assert len(after["loans"]) == n_loans
        assert len(after["payments"]) == n_pays


# ---------- PIN endpoints removed ----------
class TestPinRemoved:
    def test_pin_get_gone(self):
        r = requests.get(f"{API}/pin")
        assert r.status_code in (404, 405)

    def test_pin_post_gone(self):
        r = requests.post(f"{API}/pin", json={"pin": "1234"})
        assert r.status_code in (404, 405)

    def test_pin_verify_gone(self):
        r = requests.post(f"{API}/pin/verify", json={"pin": "1234"})
        assert r.status_code in (404, 405)
