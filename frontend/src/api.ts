import { storage } from "./utils/storage";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;
const TOKEN_KEY = "svs_access_token";

async function req(path: string, opts: RequestInit = {}) {
  const token = await storage.secureGet(TOKEN_KEY, "");
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((opts.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}/api${path}`, { ...opts, headers });
  if (!res.ok) {
    const text = await res.text();
    const err: any = new Error(`API ${res.status}: ${text}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export const api = {
  // Auth
  setupState: () => req("/auth/setup-state"),
  setupOwner: (username: string, password: string) =>
    req("/auth/setup-owner", { method: "POST", body: JSON.stringify({ username, password }) }),
  login: (username: string, password: string) =>
    req("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  me: () => req("/auth/me"),
  listUsers: () => req("/auth/users"),
  createUser: (username: string, password: string) =>
    req("/auth/users", { method: "POST", body: JSON.stringify({ username, password }) }),
  deleteUser: (id: string) => req(`/auth/users/${id}`, { method: "DELETE" }),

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
  charts: () => req("/dashboard/charts"),
  contactToday: (date?: string) => req(`/contact-today${date ? "?date=" + date : ""}`),
  monthlyReport: (month: string) => req(`/report?month=${month}`),
  calc: (data: any) => req("/calc", { method: "POST", body: JSON.stringify(data) }),

  // Backup
  exportBackup: () => req("/backup/export"),
  importBackup: (data: any) => req("/backup/import", { method: "POST", body: JSON.stringify(data) }),

  // Token helpers
  saveToken: (t: string) => storage.secureSet(TOKEN_KEY, t),
  getToken: () => storage.secureGet(TOKEN_KEY, ""),
  clearToken: () => storage.secureRemove(TOKEN_KEY),
};
