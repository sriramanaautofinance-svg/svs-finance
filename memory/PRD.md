# SVS Finance — Lending Tracker (Mobile App PRD v1.1)

## Summary
Native Expo mobile app for a small money-lending / vehicle-loan business. Ports the SVS Finance HTML ledger into a mobile-first ledger with an aged-paper aesthetic (paper, brass, ledger-green + Tiro Tamil display), plus native touches (tap-to-call, WhatsApp reminders, PDF sharing) and role-based multi-user access.

## Users & Roles
- **Owner** — full access: create/edit/delete loans, record & reverse payments, dashboard/charts/reports, manage users, backup/restore. Set up on first launch via the `/setup` screen.
- **Collector (field agent)** — restricted: view loans & installment schedules, view contact-today list, tap-to-call/WhatsApp, record payments. Cannot see money totals dashboard, cannot edit/delete loans, cannot see reports, cannot delete payments, cannot manage users. Added by the owner via Settings → Manage collectors.

## Feature List
1. **Auth (JWT)** — First-run setup owner screen; login screen for returning users; bearer token stored via `@/src/utils/storage.secureSet('svs_access_token')`; auto route to setup / login / tabs based on state.
2. **Ledger dashboard** — 4 KPI cards (Total lent / Collected / Outstanding / Overdue) + torn-paper edge, filter chips (All/Due/Overdue/Paid), search, borrower rows with rotated rubber-stamp status badges.
3. **Trend charts** (owner only) — Toggleable block with custom SVG bar charts (Monthly collections, Overdue trend, last 6 months) and a donut (Cash / NEFT / GPay split).
4. **Add / Edit / Delete loan** (owner only) — Modal form with live interest & per-installment preview.
5. **Record payment** (owner + collector) — Modal with borrower picker, amount, mode (Cash/NEFT/GPay), type (Regular/Penalty/Preclose), note; auto-updates balance & installment count.
6. **Borrower detail** — Loan summary, tap-to-call, share-as-PDF (borrower sheet), full installment schedule table.
7. **Contact Today** — Due-today list with **three** action buttons per row: 📞 call · 💬 **WhatsApp with pre-filled reminder** · 📄 share reminder-slip PDF. Header also has a "Call sheet" PDF for the whole day.
8. **Monthly report** (owner only) — Month navigator, Collected/Expected/Penalty summary, payments list, still-due list, share PDF.
9. **Manage collectors** (owner only) — Create username/password collectors, list them, delete non-owner users.
10. **Backup & Restore** (owner only) — One-tap export all data as `svs-backup-YYYY-MM-DD.json` via native share sheet; Import via document picker with **Merge** or **Replace** choice.
11. **Sign out** — Clears token and returns to `/login`.

## Business Logic (unchanged)
- Interest = principal × rate% × installments (flat). Per installment = total ÷ count.
- Weekly due date = loandate + 7·n days. Monthly = loandate + n months (day-clamped).
- Effective status: balance=0 → paid; else next-due<today → overdue; else due.

## Tech Stack
- **Backend**: FastAPI, Motor (MongoDB), Pydantic v2, PyJWT + bcrypt, uuid string IDs.
- **Frontend**: Expo SDK 54, expo-router, RN 0.81, Reanimated, react-native-svg (torn edge + charts), expo-print + expo-sharing (PDF), expo-document-picker + expo-file-system (backup/restore), expo-haptics, Ionicons.
- **Fonts**: Inter + Tiro Tamil (self-hosted TTF).

## Endpoint Matrix
| Route | Owner | Collector |
|---|---|---|
| `GET /api/auth/setup-state` | public | public |
| `POST /api/auth/setup-owner` | public (only if no owner) | – |
| `POST /api/auth/login` | public | public |
| `GET /api/auth/me` | ✓ | ✓ |
| `GET/POST/DELETE /api/auth/users` | ✓ | ✗ 403 |
| `GET /api/loans`, `/loans/{id}`, `/loans/{id}/installments` | ✓ | ✓ |
| `POST/PUT/DELETE /api/loans` | ✓ | ✗ 403 |
| `POST /api/payments` | ✓ | ✓ |
| `DELETE /api/payments/{id}` | ✓ | ✗ 403 |
| `GET /api/dashboard`, `/dashboard/charts`, `/report` | ✓ | ✗ 403 |
| `GET /api/contact-today` | ✓ | ✓ |
| `GET /api/backup/export`, `POST /api/backup/import` | ✓ | ✗ 403 |

## Seeded state
- Owner: `svs` / `1234`
- Collector: `ravi` / `ravi123`
- 3 loans (Murugan / Lakshmi / Karthik) matching the mockup numbers.

## Future
- Automated recurring WhatsApp reminders (paid Pro tier).
- Cloud sync (dropbox/gdrive).
- SMS reminders via a real gateway.
- Photo attachments for cash-received signatures.
