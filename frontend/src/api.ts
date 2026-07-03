const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

async function req(path: string, opts: RequestInit = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  return res.json();
}

export const api = {
  // PIN
  getPinState: () => req("/pin"),
  setPin: (pin: string) => req("/pin", { method: "POST", body: JSON.stringify({ pin }) }),
  verifyPin: (pin: string) => req("/pin/verify", { method: "POST", body: JSON.stringify({ pin }) }),

  // Loans
  listLoans: (status?: string, q?: string) => {
    const p = new URLSearchParams();
    if (status && status !== "all") p.set("status", status);
    if (q) p.set("q", q);
    const qs = p.toString();
    return req(`/loans${qs ? "?" + qs : ""}`);
  },
  getLoan: (id: string) => req(`/loans/${id}`),
  createLoan: (data: any) => req("/loans", { method: "POST", body: JSON.stringify(data) }),
  updateLoan: (id: string, data: any) => req(`/loans/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteLoan: (id: string) => req(`/loans/${id}`, { method: "DELETE" }),
  installments: (id: string) => req(`/loans/${id}/installments`),

  // Payments
  listPayments: (loanId?: string) => req(`/payments${loanId ? "?loan_id=" + loanId : ""}`),
  createPayment: (data: any) => req("/payments", { method: "POST", body: JSON.stringify(data) }),
  deletePayment: (id: string) => req(`/payments/${id}`, { method: "DELETE" }),

  // Dashboard / reports
  dashboard: () => req("/dashboard"),
  contactToday: (date?: string) => req(`/contact-today${date ? "?date=" + date : ""}`),
  monthlyReport: (month: string) => req(`/report?month=${month}`),
  calc: (data: any) => req("/calc", { method: "POST", body: JSON.stringify(data) }),
};
