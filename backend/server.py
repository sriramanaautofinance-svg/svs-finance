from fastapi import FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
import uuid
from datetime import datetime, date, timezone, timedelta
from calendar import monthrange

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# MongoDB connection
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ---------- Models ----------
class LoanIn(BaseModel):
    name: str
    purpose: Optional[str] = ""
    phone: Optional[str] = ""
    loandate: str  # YYYY-MM-DD
    principal: float
    interest: float  # % per installment
    insttype: Literal["monthly", "weekly"] = "monthly"
    instcount: int = 12
    status: Literal["due", "overdue", "paid"] = "due"


class Loan(LoanIn):
    id: str = Field(default_factory=lambda: f"e_{uuid.uuid4().hex[:10]}")
    paid: float = 0.0
    instpaid: int = 0
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class PaymentIn(BaseModel):
    entryId: str
    amount: float
    date: str  # YYYY-MM-DD
    mode: Literal["Cash", "NEFT", "GPay"] = "Cash"
    type: Literal["regular", "penalty", "preclosure"] = "regular"
    note: Optional[str] = ""


class Payment(PaymentIn):
    id: str = Field(default_factory=lambda: f"p_{uuid.uuid4().hex[:10]}")
    name: str = ""
    purpose: str = ""
    instLabel: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class PinSet(BaseModel):
    pin: str


# ---------- Helpers ----------
def total_interest(loan: dict) -> float:
    return round(float(loan["principal"]) * (float(loan["interest"]) / 100.0) * int(loan["instcount"]), 2)


def total_payable(loan: dict) -> float:
    return round(float(loan["principal"]) + total_interest(loan), 2)


def per_installment(loan: dict) -> float:
    c = max(1, int(loan["instcount"]))
    return round(total_payable(loan) / c, 2)


def balance_of(loan: dict) -> float:
    return round(total_payable(loan) - float(loan.get("paid", 0)), 2)


def add_months(d: date, n: int) -> date:
    m = d.month - 1 + n
    y = d.year + m // 12
    m = m % 12 + 1
    dd = min(d.day, monthrange(y, m)[1])
    return date(y, m, dd)


def installment_due_date(loan: dict, n: int) -> date:
    d = datetime.strptime(loan["loandate"], "%Y-%m-%d").date()
    if loan["insttype"] == "weekly":
        return d + timedelta(days=7 * n)
    return add_months(d, n)


def next_due_date(loan: dict) -> Optional[date]:
    n = int(loan.get("instpaid", 0)) + 1
    if n > int(loan["instcount"]):
        return None
    return installment_due_date(loan, n)


def effective_status(loan: dict) -> str:
    if balance_of(loan) <= 0:
        return "paid"
    nd = next_due_date(loan)
    if nd is not None and nd < date.today():
        return "overdue"
    if loan.get("status") == "overdue":
        return "overdue"
    return "due"


def recalc_status(loan: dict) -> dict:
    per = per_installment(loan)
    loan["instpaid"] = min(int(loan["instcount"]), int((float(loan.get("paid", 0)) / per) + 1e-9)) if per > 0 else 0
    loan["status"] = effective_status(loan)
    return loan


def loan_out(loan: dict) -> dict:
    loan = dict(loan)
    loan.pop("_id", None)
    loan["total_interest"] = total_interest(loan)
    loan["total_payable"] = total_payable(loan)
    loan["per_installment"] = per_installment(loan)
    loan["balance"] = balance_of(loan)
    loan["effective_status"] = effective_status(loan)
    nd = next_due_date(loan)
    loan["next_due_date"] = nd.isoformat() if nd else None
    return loan


def payment_out(p: dict) -> dict:
    p = dict(p)
    p.pop("_id", None)
    return p


# ---------- Routes ----------
@api_router.get("/")
async def root():
    return {"message": "SVS Finance API"}


# PIN
@api_router.get("/pin")
async def get_pin_state():
    doc = await db.settings.find_one({"key": "pin"})
    return {"isSet": bool(doc)}


@api_router.post("/pin")
async def set_pin(body: PinSet):
    if not body.pin.isdigit() or not (4 <= len(body.pin) <= 6):
        raise HTTPException(400, "PIN must be 4-6 digits")
    await db.settings.update_one(
        {"key": "pin"}, {"$set": {"key": "pin", "pin": body.pin}}, upsert=True
    )
    return {"ok": True}


@api_router.post("/pin/verify")
async def verify_pin(body: PinSet):
    doc = await db.settings.find_one({"key": "pin"})
    if not doc:
        raise HTTPException(400, "PIN not set")
    return {"ok": doc.get("pin") == body.pin}


# Loans
@api_router.get("/loans")
async def list_loans(status: Optional[str] = None, q: Optional[str] = None):
    cursor = db.loans.find({}, {"_id": 0}).sort("created_at", -1)
    out = []
    async for loan in cursor:
        item = loan_out(loan)
        if status and status != "all" and item["effective_status"] != status:
            continue
        if q:
            ql = q.lower()
            if ql not in (item.get("name", "").lower()) and ql not in (item.get("purpose", "").lower()):
                continue
        out.append(item)
    return out


@api_router.get("/loans/{loan_id}")
async def get_loan(loan_id: str):
    loan = await db.loans.find_one({"id": loan_id}, {"_id": 0})
    if not loan:
        raise HTTPException(404, "Loan not found")
    return loan_out(loan)


@api_router.post("/loans")
async def create_loan(body: LoanIn):
    loan = Loan(**body.dict()).dict()
    loan = recalc_status(loan)
    await db.loans.insert_one(loan.copy())
    return loan_out(loan)


@api_router.put("/loans/{loan_id}")
async def update_loan(loan_id: str, body: LoanIn):
    existing = await db.loans.find_one({"id": loan_id}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "Loan not found")
    existing.update(body.dict())
    existing = recalc_status(existing)
    await db.loans.update_one({"id": loan_id}, {"$set": existing})
    return loan_out(existing)


@api_router.delete("/loans/{loan_id}")
async def delete_loan(loan_id: str):
    await db.loans.delete_one({"id": loan_id})
    await db.payments.delete_many({"entryId": loan_id})
    return {"ok": True}


# Payments
@api_router.get("/payments")
async def list_payments(loan_id: Optional[str] = None):
    query = {"entryId": loan_id} if loan_id else {}
    cursor = db.payments.find(query, {"_id": 0}).sort("date", -1)
    return [payment_out(p) async for p in cursor]


@api_router.post("/payments")
async def create_payment(body: PaymentIn):
    loan = await db.loans.find_one({"id": body.entryId}, {"_id": 0})
    if not loan:
        raise HTTPException(404, "Loan not found")

    p = Payment(**body.dict())
    p.name = loan.get("name", "")
    p.purpose = loan.get("purpose", "")

    if body.type == "regular":
        prev_paid = float(loan.get("paid", 0))
        per = per_installment(loan)
        new_paid = min(total_payable(loan), prev_paid + body.amount)
        loan["paid"] = round(new_paid, 2)
        old_inst = int(loan.get("instpaid", 0))
        new_inst = min(int(loan["instcount"]), int((new_paid / per) + 1e-9)) if per > 0 else 0
        if new_inst > old_inst:
            if new_inst == old_inst + 1:
                p.instLabel = f"Installment #{new_inst}"
            else:
                p.instLabel = f"Installments #{old_inst+1}\u2013{new_inst}"
        else:
            p.instLabel = "Partial payment"
    elif body.type == "preclosure":
        loan["paid"] = total_payable(loan)
        p.instLabel = "Pre-closure"
    else:  # penalty
        p.instLabel = "Penalty"

    loan = recalc_status(loan)
    await db.loans.update_one({"id": loan["id"]}, {"$set": loan})
    await db.payments.insert_one(p.dict().copy())
    return payment_out(p.dict())


@api_router.delete("/payments/{payment_id}")
async def delete_payment(payment_id: str):
    p = await db.payments.find_one({"id": payment_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Payment not found")
    if p["type"] in ("regular", "preclosure"):
        loan = await db.loans.find_one({"id": p["entryId"]}, {"_id": 0})
        if loan:
            if p["type"] == "preclosure":
                loan["paid"] = max(0.0, float(loan.get("paid", 0)) - float(p["amount"]))
            else:
                loan["paid"] = max(0.0, float(loan.get("paid", 0)) - float(p["amount"]))
            loan = recalc_status(loan)
            await db.loans.update_one({"id": loan["id"]}, {"$set": loan})
    await db.payments.delete_one({"id": payment_id})
    return {"ok": True}


# Dashboard summary
@api_router.get("/dashboard")
async def dashboard():
    loans = [loan_out(x) async for x in db.loans.find({}, {"_id": 0})]
    total_lent = sum(x["principal"] for x in loans)
    collected = sum(x["paid"] for x in loans)
    outstanding = sum(x["balance"] for x in loans)
    overdue_amt = sum(x["balance"] for x in loans if x["effective_status"] == "overdue")
    counts = {
        "total": len(loans),
        "paid": sum(1 for x in loans if x["effective_status"] == "paid"),
        "due": sum(1 for x in loans if x["effective_status"] == "due"),
        "overdue": sum(1 for x in loans if x["effective_status"] == "overdue"),
    }
    return {
        "total_lent": round(total_lent, 2),
        "collected": round(collected, 2),
        "outstanding": round(outstanding, 2),
        "overdue": round(overdue_amt, 2),
        "counts": counts,
    }


# Contact today
@api_router.get("/contact-today")
async def contact_today(date_: Optional[str] = Query(None, alias="date")):
    target = datetime.strptime(date_, "%Y-%m-%d").date() if date_ else date.today()
    out = []
    async for loan in db.loans.find({}, {"_id": 0}):
        item = loan_out(loan)
        if item["effective_status"] == "paid":
            continue
        # Find upcoming or due installments due <= target
        for n in range(int(loan["instpaid"]) + 1, int(loan["instcount"]) + 1):
            due = installment_due_date(loan, n)
            if due <= target:
                out.append(
                    {
                        "loan": item,
                        "installment_no": n,
                        "due_date": due.isoformat(),
                        "amount": item["per_installment"],
                        "days_overdue": (target - due).days,
                    }
                )
                break  # only earliest per borrower
    return {"date": target.isoformat(), "items": out}


# Installments schedule for a loan
@api_router.get("/loans/{loan_id}/installments")
async def installments(loan_id: str):
    loan = await db.loans.find_one({"id": loan_id}, {"_id": 0})
    if not loan:
        raise HTTPException(404, "Loan not found")
    per = per_installment(loan)
    inst_paid = int(loan.get("instpaid", 0))
    items = []
    today = date.today()
    for n in range(1, int(loan["instcount"]) + 1):
        due = installment_due_date(loan, n)
        if n <= inst_paid:
            st = "paid"
        elif due < today:
            st = "overdue"
        else:
            st = "due"
        items.append({"n": n, "due_date": due.isoformat(), "amount": per, "status": st})
    return {"loan": loan_out(loan), "items": items}


# Monthly report
@api_router.get("/report")
async def monthly_report(month: str = Query(..., description="YYYY-MM")):
    y, m = [int(x) for x in month.split("-")]
    start = date(y, m, 1)
    end_day = monthrange(y, m)[1]
    end = date(y, m, end_day)

    payments = []
    async for p in db.payments.find({}, {"_id": 0}):
        pd = datetime.strptime(p["date"], "%Y-%m-%d").date()
        if start <= pd <= end:
            payments.append(payment_out(p))

    total_collected = sum(p["amount"] for p in payments if p["type"] in ("regular", "preclosure"))
    total_penalty = sum(p["amount"] for p in payments if p["type"] == "penalty")

    # Expected this month = sum of per-installment where due date falls in this month
    expected = 0.0
    who_paid = set()
    who_due = []
    async for loan in db.loans.find({}, {"_id": 0}):
        per = per_installment(loan)
        for n in range(1, int(loan["instcount"]) + 1):
            due = installment_due_date(loan, n)
            if start <= due <= end:
                expected += per
                if n <= int(loan.get("instpaid", 0)):
                    who_paid.add(loan["id"])
                else:
                    who_due.append({"loan": loan_out(loan), "n": n, "due_date": due.isoformat(), "amount": per})

    return {
        "month": month,
        "total_collected": round(total_collected, 2),
        "total_penalty": round(total_penalty, 2),
        "expected": round(expected, 2),
        "payments": sorted(payments, key=lambda x: x["date"]),
        "who_due": who_due,
        "who_paid_count": len(who_paid),
    }


# Interest / installment preview (for form)
@api_router.post("/calc")
async def calc(body: dict):
    try:
        loan = {
            "principal": float(body.get("principal", 0)),
            "interest": float(body.get("interest", 0)),
            "instcount": int(body.get("instcount", 1)),
        }
    except Exception:
        raise HTTPException(400, "Invalid input")
    return {
        "total_interest": total_interest(loan),
        "total_payable": total_payable(loan),
        "per_installment": per_installment(loan),
    }


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
