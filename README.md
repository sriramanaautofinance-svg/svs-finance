# SVS Finance — Lending Tracker

A native Expo + FastAPI mobile app for a small money-lending / vehicle-loan business.

- **Frontend:** Expo SDK 54 (Expo Router, React Native 0.81)
- **Backend:** FastAPI + MongoDB (via Motor)
- **Auth:** JWT bearer tokens, bcrypt password hashing
- **Roles:** Owner (full access) and Collector (record-payments only)

## Features

- Ledger dashboard with KPI cards + trend charts (monthly collections, overdue trend, cash/NEFT/GPay mode split)
- Add/edit/delete loans with live interest & per-installment preview
- Record payments (Cash / NEFT / GPay · Regular / Penalty / Pre-closure)
- Contact-Today follow-up list with tap-to-call, WhatsApp reminder deep-link, and share-reminder-slip PDF
- Borrower detail sheet with full installment schedule and share-as-PDF
- Monthly report (Collected / Expected / Penalty + per-borrower breakdown), share as PDF
- Multi-user with role-based access (Owner + Collectors)
- Data backup & restore (JSON export + import, merge or replace)

## Running locally

```bash
# Backend
cd backend
cp .env.example .env      # then edit MONGO_URL, JWT_SECRET
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8001 --reload

# Frontend
cd ../frontend
cp .env.example .env      # then set EXPO_PUBLIC_BACKEND_URL
yarn install
yarn start                 # scan QR with Expo Go
```

## Deploying to production (FREE)

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for a step-by-step guide to hosting this app for ₹0/month using:

- **GitHub** — code storage
- **MongoDB Atlas** — free 512 MB cloud database
- **Render.com** — free FastAPI hosting
- **EAS Build** — free Android APK builds (30/month)

Total setup time: ~45 minutes.

## Screens

1. **Setup / Login** — first-run creates an owner account; returning users sign in.
2. **Ledger** — dashboard with totals, filter chips, borrower list, add/pay FABs.
3. **Contact** — daily follow-up list with call / WhatsApp / share-PDF actions.
4. **Reports** (owner only) — month-by-month summary with PDF export.
5. **Settings** — manage collectors, export/import backup, sign out.

## License

MIT — do whatever you want with this.
