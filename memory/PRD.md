# SVS Finance — Lending Tracker (Mobile App PRD)

## Summary
A native Expo mobile app that ports the SVS Finance HTML lending register into a functional, offline-capable mobile ledger for a small money-lending / vehicle-loan business. The app preserves the tactile "aged paper + brass + ledger green" aesthetic while adapting all print flows into share-as-PDF and adding native touches (tap-to-call, PIN lock).

## Users
- Small-business lender who manually records loans, tracks installment collections, follows up with borrowers, and shares periodic statements with them.

## Feature List (implemented)
1. **PIN lock** — 4-digit passcode set on first launch (stored in Mongo, verified server-side). Lock now + Change passcode in Settings.
2. **Ledger dashboard** — Sticky letterhead (SR emblem + brand) with 4 KPI cards (Total Lent / Collected / Outstanding / Overdue). Filter chips (All / Due / Overdue / Paid), search by name/purpose, borrower rows with rotated rubber-stamp status badges, torn-paper edge under header.
3. **Add / Edit loan** — Bottom-modal form with live calculation preview (total interest, total payable, per-installment). Fields: name, vehicle/purpose, phone, loan date, principal, interest % per installment, weekly/monthly, count.
4. **Record payment** — Bottom-modal form with borrower picker, amount (auto-fills per-installment or balance based on type), date, mode (Cash / NEFT / GPay), type (Regular / Penalty / Pre-close), optional note. Auto-updates paid amount, installments-paid count, generates instLabel ("Installment #7" or "Installments #1–6").
5. **Borrower detail** — Full loan summary + installment schedule table with per-row status (paid / due / overdue). Tap-to-call, Edit, Record payment, Delete, Share as PDF (borrower sheet).
6. **Contact Today** — List of borrowers with next unpaid installment due today or overdue, with days-overdue indicator, call button, share individual reminder-slip PDF, and share a consolidated call-sheet PDF.
7. **Monthly report** — Month navigator (prev/next), summary (Collected / Expected / Penalty), full payments list, still-due list, share as PDF.
8. **Settings** — Lock now, Change passcode, About.

## Business Logic
- **Interest**: flat rate per installment × principal × count.
- **Total payable** = principal + total interest.
- **Per installment** = total payable ÷ count.
- **Effective status**: balance=0 → paid; next due date < today → overdue; else due.
- **Weekly**: installment n due = loandate + 7·n days.
- **Monthly**: installment n due = loandate + n months (day clamped to month length).
- **Payments**: regular → increments paid + instpaid; penalty → logged, no balance change; preclosure → sets balance to 0 + status paid.

## Tech Stack
- **Backend**: FastAPI + Motor (MongoDB), Pydantic v2, uuid string IDs (no ObjectId in responses).
- **Frontend**: Expo SDK 54, Expo Router, React Native 0.81, Reanimated, react-native-svg (torn edge), expo-print + expo-sharing (PDF), expo-haptics (dialpad + chips), Ionicons, `@/src/utils/storage` (web-safe secure store).
- **Fonts**: Inter (UI) + Tiro Tamil (display), self-hosted TTF in `/app/frontend/assets/fonts`.

## Endpoints
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/pin` | { isSet } |
| POST | `/api/pin` | Set pin |
| POST | `/api/pin/verify` | Verify pin |
| GET/POST | `/api/loans` | List / create |
| GET/PUT/DELETE | `/api/loans/{id}` | Read / update / delete (cascade payments) |
| GET | `/api/loans/{id}/installments` | Full schedule |
| GET/POST | `/api/payments` | List (loan_id filter) / create |
| DELETE | `/api/payments/{id}` | Delete (reverses balance) |
| GET | `/api/dashboard` | KPIs |
| GET | `/api/contact-today?date=` | Follow-ups |
| GET | `/api/report?month=YYYY-MM` | Monthly report |
| POST | `/api/calc` | Loan preview math |

## Seeded state
- 3 sample loans (Murugan / Lakshmi / Karthik) matching the numbers in the original HTML mockup so dashboard reads ₹1,27,000 / ₹98,747 / ₹66,153.
- PIN: 1234.

## Future
- WhatsApp direct-reminder integration.
- Charts (collections trend).
- Multi-user with role separation (owner vs field agent).
