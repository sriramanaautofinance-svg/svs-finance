import { inr, formatDate } from "./theme";

const CSS = `
  body { font-family: 'Georgia', serif; color: #1C1B19; background: #FBF7EE; padding: 32px; margin: 0; }
  .head { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #0F3D2E; padding-bottom: 12px; }
  .brand { font-size: 22px; font-weight: 700; color: #0F3D2E; }
  .sub { font-size: 11px; color: #7A6E52; letter-spacing: 1px; text-transform: uppercase; }
  .emblem { width: 44px; height: 44px; border: 2px solid #B8862C; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #0F3D2E; font-weight: 700; }
  h2 { font-size: 16px; margin: 24px 0 8px; color: #0F3D2E; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; margin: 12px 0; }
  .lbl { font-size: 11px; color: #7A6E52; text-transform: uppercase; letter-spacing: 0.5px; }
  .val { font-size: 14px; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
  th { text-align: left; padding: 8px; background: #F3EEE1; border-bottom: 1px solid #D8CFB9; color: #7A6E52; text-transform: uppercase; font-size: 10px; letter-spacing: 0.5px; }
  td { padding: 8px; border-bottom: 1px solid #E7E0CE; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .paid { color: #3F6B4F; font-weight: 600; }
  .due { color: #B8862C; font-weight: 600; }
  .overdue { color: #A23B2E; font-weight: 700; }
  .note { font-size: 11px; color: #7A6E52; margin-top: 24px; font-style: italic; }
  .sig { margin-top: 48px; display: flex; justify-content: space-between; }
  .sigLine { border-top: 1px solid #1C1B19; width: 200px; padding-top: 6px; font-size: 11px; text-align: center; color: #7A6E52; }
`;

function header(subtitle: string) {
  return `
    <div class="head">
      <div style="display:flex; align-items:center; gap:12px;">
        <div class="emblem">SR</div>
        <div>
          <div class="brand">SVS Finance</div>
          <div class="sub">${subtitle}</div>
        </div>
      </div>
      <div style="text-align:right; font-size: 11px; color:#7A6E52;">${formatDate(new Date().toISOString())}</div>
    </div>
  `;
}

export function buildBorrowerSheetHTML(loan: any, items: any[]) {
  const rows = items
    .map(
      (it) => `<tr>
        <td>${it.n}</td>
        <td>${formatDate(it.due_date)}</td>
        <td class="num">${inr(it.amount)}</td>
        <td class="${it.status}">${it.status.toUpperCase()}</td>
      </tr>`
    )
    .join("");

  return `<html><head><meta charset="utf-8"><style>${CSS}</style></head><body>
    ${header("Borrower Copy")}
    <h2>${loan.name}</h2>
    <div class="grid">
      <div><div class="lbl">Vehicle / Purpose</div><div class="val">${loan.purpose || "—"}</div></div>
      <div><div class="lbl">Phone</div><div class="val">${loan.phone || "—"}</div></div>
      <div><div class="lbl">Loan date</div><div class="val">${formatDate(loan.loandate)}</div></div>
      <div><div class="lbl">Installments</div><div class="val">${loan.instpaid}/${loan.instcount} · ${loan.insttype}</div></div>
      <div><div class="lbl">Principal</div><div class="val">${inr(loan.principal)}</div></div>
      <div><div class="lbl">Interest (${loan.interest}% × ${loan.instcount})</div><div class="val">${inr(loan.total_interest)}</div></div>
      <div><div class="lbl">Total payable</div><div class="val">${inr(loan.total_payable)}</div></div>
      <div><div class="lbl">Per installment</div><div class="val">${inr(loan.per_installment)}</div></div>
      <div><div class="lbl">Paid so far</div><div class="val paid">${inr(loan.paid)}</div></div>
      <div><div class="lbl">Balance</div><div class="val ${loan.effective_status === "overdue" ? "overdue" : "due"}">${inr(loan.balance)}</div></div>
    </div>

    <h2>Installment schedule</h2>
    <table>
      <thead><tr><th>#</th><th>Due date</th><th class="num">Amount</th><th>Status</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>

    <p class="note">This document is a summary of your loan account. Keep it for reference.</p>
    <div class="sig">
      <div class="sigLine">Borrower signature</div>
      <div class="sigLine">Lender signature</div>
    </div>
  </body></html>`;
}

export function buildReminderSlipHTML(item: any) {
  const loan = item.loan;
  return `<html><head><meta charset="utf-8"><style>${CSS}</style></head><body>
    ${header("Payment Reminder")}
    <h2>Reminder for ${loan.name}</h2>
    <p style="font-size:13px; color:#1C1B19;">
      Namaste ${loan.name}, this is a friendly reminder that installment
      <b>#${item.installment_no}</b> of <b>${inr(item.amount)}</b> is due on
      <b>${formatDate(item.due_date)}</b>.
    </p>
    <div class="grid">
      <div><div class="lbl">Purpose</div><div class="val">${loan.purpose || "—"}</div></div>
      <div><div class="lbl">Installment</div><div class="val">#${item.installment_no} of ${loan.instcount}</div></div>
      <div><div class="lbl">Amount due</div><div class="val overdue">${inr(item.amount)}</div></div>
      <div><div class="lbl">Balance remaining</div><div class="val">${inr(loan.balance)}</div></div>
    </div>
    <p class="note">Please arrange the payment at your earliest convenience. Modes accepted: Cash, NEFT, GPay.</p>
  </body></html>`;
}

export function buildCallSheetHTML(date: string, items: any[]) {
  const rows = items
    .map(
      (it) => `<tr>
      <td>${it.loan.name}</td>
      <td>${it.loan.phone || "—"}</td>
      <td>${it.loan.purpose || "—"}</td>
      <td>#${it.installment_no}</td>
      <td class="num">${inr(it.amount)}</td>
      <td>${it.days_overdue > 0 ? `<span class="overdue">${it.days_overdue}d late</span>` : "Due today"}</td>
    </tr>`
    )
    .join("");
  return `<html><head><meta charset="utf-8"><style>${CSS}</style></head><body>
    ${header("Call Sheet")}
    <h2>Follow-ups for ${formatDate(date)}</h2>
    <table>
      <thead><tr><th>Borrower</th><th>Phone</th><th>Purpose</th><th>Inst.</th><th class="num">Amount</th><th>Status</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="6" style="text-align:center; color:#7A6E52;">No follow-ups.</td></tr>`}</tbody>
    </table>
  </body></html>`;
}

export function buildMonthlyReportHTML(data: any) {
  const pays = (data.payments || [])
    .map(
      (p: any) => `<tr>
      <td>${formatDate(p.date)}</td>
      <td>${p.name}</td>
      <td>${p.mode}</td>
      <td>${p.type}</td>
      <td class="num paid">${inr(p.amount)}</td>
    </tr>`
    )
    .join("");
  const dues = (data.who_due || [])
    .map(
      (d: any) => `<tr>
      <td>${d.loan.name}</td>
      <td>#${d.n}</td>
      <td>${formatDate(d.due_date)}</td>
      <td class="num overdue">${inr(d.amount)}</td>
    </tr>`
    )
    .join("");
  return `<html><head><meta charset="utf-8"><style>${CSS}</style></head><body>
    ${header(`Monthly Report — ${data.month}`)}
    <div class="grid" style="grid-template-columns: repeat(3, 1fr);">
      <div><div class="lbl">Collected</div><div class="val paid">${inr(data.total_collected)}</div></div>
      <div><div class="lbl">Expected</div><div class="val due">${inr(data.expected)}</div></div>
      <div><div class="lbl">Penalty received</div><div class="val overdue">${inr(data.total_penalty)}</div></div>
    </div>
    <h2>Payments (${data.payments?.length || 0})</h2>
    <table>
      <thead><tr><th>Date</th><th>Borrower</th><th>Mode</th><th>Type</th><th class="num">Amount</th></tr></thead>
      <tbody>${pays || `<tr><td colspan="5" style="text-align:center;color:#7A6E52;">No payments this month.</td></tr>`}</tbody>
    </table>
    <h2>Still due (${data.who_due?.length || 0})</h2>
    <table>
      <thead><tr><th>Borrower</th><th>Inst.</th><th>Due</th><th class="num">Amount</th></tr></thead>
      <tbody>${dues || `<tr><td colspan="4" style="text-align:center;color:#7A6E52;">All clear.</td></tr>`}</tbody>
    </table>
  </body></html>`;
}
