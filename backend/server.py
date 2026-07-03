from fastapi import FastAPI, APIRouter, HTTPException, Query, Depends, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import bcrypt
import jwt
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
import uuid
from datetime import datetime, date, timezone, timedelta
from calendar import monthrange

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALG = "HS256"
JWT_EXP_MINUTES = int(os.environ.get("ACCESS_TOKEN_EXPIRE_MINUTES", 43200))

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ---------- Auth helpers ----------
def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False


def create_token(username: str, role: str) -> str:
    payload = {
        "sub": username,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=JWT_EXP_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


async def get_current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Missing bearer token")
    token = authorization.split(" ", 1)[1]
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid or expired token")
    user = await db.users.find_one({"username": payload.get("sub")}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(401, "User not found")
    return user


def require_owner(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "owner":
        raise HTTPException(403, "Owner privileges required")
    return user


# ---------- Models ----------
class UserCreate(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    id: str
    username: str
    role: str


class LoginIn(BaseModel):
    username: str
    password: str


class LoanIn(BaseModel):
    name: str
    purpose: Optional[str] = ""
    phone: Optional[str] = ""
    loandate: str
    principal: float
    interest: float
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
    date: str
    mode: Literal["Cash", "NEFT", "GPay"] = "Cash"
    type: Literal["regular", "penalty", "preclosure"] = "regular"
    note: Optional[str] = ""


class Payment(PaymentIn):
    id: str = Field(default_factory=lambda: f"p_{uuid.uuid4().hex[:10]}")
    name: str = ""
    purpose: str = ""
    instLabel: str = ""
    recorded_by: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class ImportPayload(BaseModel):
    loans: List[dict] = []
    payments: List[dict] = []
    replace: bool = False


# ---------- Loan math ----------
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


# ---------- Root ----------
@api_router.get("/")
async def root():
    return {"message": "SVS Finance API"}


# ---------- Auth ----------
@api_router.get("/auth/setup-state")
async def setup_state():
    owner_count = await db.users.count_documents({"role": "owner"})
    return {"hasOwner": owner_count > 0}


@api_router.post("/auth/setup-owner")
async def setup_owner(body: UserCreate):
    if await db.users.count_documents({"role": "owner"}) > 0:
        raise HTTPException(400, "Owner already exists")
    if len(body.password) < 4:
        raise HTTPException(400, "Password must be at least 4 characters")
    uname = body.username.strip().lower()
    if not uname:
        raise HTTPException(400, "Username required")
    user = {
        "id": f"u_{uuid.uuid4().hex[:10]}",
        "username": uname,
        "password": hash_password(body.password),
        "role": "owner",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(user.copy())
    token = create_token(uname, "owner")
    return {"access_token": token, "token_type": "bearer", "username": uname, "role": "owner"}


@api_router.post("/auth/login")
async def login(body: LoginIn):
    uname = body.username.strip().lower()
    user = await db.users.find_one({"username": uname})
    if not user or not verify_password(body.password, user["password"]):
        raise HTTPException(401, "Invalid username or password")
    token = create_token(uname, user["role"])
    return {"access_token": token, "token_type": "bearer", "username": uname, "role": user["role"]}


@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return {"username": user["username"], "role": user["role"], "id": user["id"]}


@api_router.get("/auth/users")
async def list_users(user: dict = Depends(require_owner)):
    users = []
    async for u in db.users.find({}, {"_id": 0, "password": 0}):
        users.append(u)
    return users


@api_router.post("/auth/users")
async def create_user(body: UserCreate, user: dict = Depends(require_owner)):
    uname = body.username.strip().lower()
    if not uname:
        raise HTTPException(400, "Username required")
    if await db.users.find_one({"username": uname}):
        raise HTTPException(400, "Username already taken")
    if len(body.password) < 4:
        raise HTTPException(400, "Password must be at least 4 characters")
    doc = {
        "id": f"u_{uuid.uuid4().hex[:10]}",
        "username": uname,
        "password": hash_password(body.password),
        "role": "collector",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(doc.copy())
    return {"id": doc["id"], "username": uname, "role": "collector"}


@api_router.delete("/auth/users/{user_id}")
async def delete_user(user_id: str, user: dict = Depends(require_owner)):
    target = await db.users.find_one({"id": user_id})
    if not target:
        raise HTTPException(404, "User not found")
    if target["role"] == "owner":
        raise HTTPException(400, "Cannot delete owner")
    await db.users.delete_one({"id": user_id})
    return {"ok": True}


# ---------- Loans ----------
@api_router.get("/loans")
async def list_loans(status: Optional[str] = None, q: Optional[str] = None, user: dict = Depends(get_current_user)):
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
async def get_loan(loan_id: str, user: dict = Depends(get_current_user)):
    loan = await db.loans.find_one({"id": loan_id}, {"_id": 0})
    if not loan:
        raise HTTPException(404, "Loan not found")
    return loan_out(loan)


@api_router.post("/loans")
async def create_loan(body: LoanIn, user: dict = Depends(require_owner)):
    loan = Loan(**body.dict()).dict()
    loan = recalc_status(loan)
    await db.loans.insert_one(loan.copy())
    return loan_out(loan)


@api_router.put("/loans/{loan_id}")
async def update_loan(loan_id: str, body: LoanIn, user: dict = Depends(require_owner)):
    existing = await db.loans.find_one({"id": loan_id}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "Loan not found")
    existing.update(body.dict())
    existing = recalc_status(existing)
    await db.loans.update_one({"id": loan_id}, {"$set": existing})
    return loan_out(existing)


@api_router.delete("/loans/{loan_id}")
async def delete_loan(loan_id: str, user: dict = Depends(require_owner)):
    await db.loans.delete_one({"id": loan_id})
    await db.payments.delete_many({"entryId": loan_id})
    return {"ok": True}


@api_router.get("/loans/{loan_id}/installments")
async def installments(loan_id: str, user: dict = Depends(get_current_user)):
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


# ---------- Payments ----------
@api_router.get("/payments")
async def list_payments(loan_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    query = {"entryId": loan_id} if loan_id else {}
    cursor = db.payments.find(query, {"_id": 0}).sort("date", -1)
    return [payment_out(p) async for p in cursor]


@api_router.post("/payments")
async def create_payment(body: PaymentIn, user: dict = Depends(get_current_user)):
    loan = await db.loans.find_one({"id": body.entryId}, {"_id": 0})
    if not loan:
        raise HTTPException(404, "Loan not found")
    p = Payment(**body.dict())
    p.name = loan.get("name", "")
    p.purpose = loan.get("purpose", "")
    p.recorded_by = user["username"]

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
    else:
        p.instLabel = "Penalty"

    loan = recalc_status(loan)
    await db.loans.update_one({"id": loan["id"]}, {"$set": loan})
    await db.payments.insert_one(p.dict().copy())
    return payment_out(p.dict())


@api_router.delete("/payments/{payment_id}")
async def delete_payment(payment_id: str, user: dict = Depends(require_owner)):
    p = await db.payments.find_one({"id": payment_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Payment not found")
    if p["type"] in ("regular", "preclosure"):
        loan = await db.loans.find_one({"id": p["entryId"]}, {"_id": 0})
        if loan:
            loan["paid"] = max(0.0, float(loan.get("paid", 0)) - float(p["amount"]))
            loan = recalc_status(loan)
            await db.loans.update_one({"id": loan["id"]}, {"$set": loan})
    await db.payments.delete_one({"id": payment_id})
    return {"ok": True}


# ---------- Dashboard / Reports (owner only) ----------
@api_router.get("/dashboard")
async def dashboard(user: dict = Depends(require_owner)):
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


@api_router.get("/dashboard/charts")
async def dashboard_charts(user: dict = Depends(require_owner)):
    """Trend data for the last 6 months: collections per month + mode breakdown."""
    today = date.today()
    months: List[str] = []
    for i in range(5, -1, -1):
        y = today.year + ((today.month - 1 - i) // 12)
        m = ((today.month - 1 - i) % 12) + 1
        months.append(f"{y}-{str(m).zfill(2)}")

    payments = []
    async for p in db.payments.find({}, {"_id": 0}):
        payments.append(p)

    monthly = {m: 0.0 for m in months}
    mode_split = {"Cash": 0.0, "NEFT": 0.0, "GPay": 0.0}
    for p in payments:
        if p["type"] not in ("regular", "preclosure"):
            continue
        m = p["date"][:7]
        if m in monthly:
            monthly[m] += float(p["amount"])
        mode_split[p.get("mode", "Cash")] = mode_split.get(p.get("mode", "Cash"), 0.0) + float(p["amount"])

    loans = [loan_out(x) async for x in db.loans.find({}, {"_id": 0})]
    overdue_trend = {m: 0.0 for m in months}
    for m in months:
        y, mo = int(m[:4]), int(m[5:])
        last = date(y, mo, monthrange(y, mo)[1])
        for loan in loans:
            for n in range(1, int(loan["instcount"]) + 1):
                due = installment_due_date(loan, n)
                if due > last:
                    continue
                if n <= int(loan.get("instpaid", 0)):
                    continue
                overdue_trend[m] += per_installment(loan)

    return {
        "months": months,
        "monthly_collections": [round(monthly[m], 2) for m in months],
        "overdue_trend": [round(overdue_trend[m], 2) for m in months],
        "mode_split": {k: round(v, 2) for k, v in mode_split.items()},
    }


@api_router.get("/contact-today")
async def contact_today(date_: Optional[str] = Query(None, alias="date"), user: dict = Depends(get_current_user)):
    target = datetime.strptime(date_, "%Y-%m-%d").date() if date_ else date.today()
    out = []
    async for loan in db.loans.find({}, {"_id": 0}):
        item = loan_out(loan)
        if item["effective_status"] == "paid":
            continue
        for n in range(int(loan["instpaid"]) + 1, int(loan["instcount"]) + 1):
            due = installment_due_date(loan, n)
            if due <= target:
                out.append({
                    "loan": item,
                    "installment_no": n,
                    "due_date": due.isoformat(),
                    "amount": item["per_installment"],
                    "days_overdue": (target - due).days,
                })
                break
    return {"date": target.isoformat(), "items": out}


@api_router.get("/report")
async def monthly_report(month: str = Query(...), user: dict = Depends(require_owner)):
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


@api_router.post("/calc")
async def calc(body: dict, user: dict = Depends(get_current_user)):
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


# ---------- Backup / Restore (owner only) ----------
@api_router.get("/backup/export")
async def backup_export(user: dict = Depends(require_owner)):
    loans = [dict(x, **{"_id": None}) async for x in db.loans.find({}, {"_id": 0})]
    payments = [dict(x, **{"_id": None}) async for x in db.payments.find({}, {"_id": 0})]
    for r in loans + payments:
        r.pop("_id", None)
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "loans": loans,
        "payments": payments,
    }


@api_router.post("/backup/import")
async def backup_import(body: ImportPayload, user: dict = Depends(require_owner)):
    if body.replace:
        await db.loans.delete_many({})
        await db.payments.delete_many({})
    inserted_loans = 0
    inserted_payments = 0
    for lo in body.loans:
        lo = dict(lo)
        lo.pop("_id", None)
        if not lo.get("id"):
            lo["id"] = f"e_{uuid.uuid4().hex[:10]}"
        try:
            lo = recalc_status(lo)
            await db.loans.update_one({"id": lo["id"]}, {"$set": lo}, upsert=True)
            inserted_loans += 1
        except Exception:
            pass
    for p in body.payments:
        p = dict(p)
        p.pop("_id", None)
        if not p.get("id"):
            p["id"] = f"p_{uuid.uuid4().hex[:10]}"
        try:
            await db.payments.update_one({"id": p["id"]}, {"$set": p}, upsert=True)
            inserted_payments += 1
        except Exception:
            pass
    return {"ok": True, "loans": inserted_loans, "payments": inserted_payments}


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
