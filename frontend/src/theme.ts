export const C = {
  paper: "#FBF7EE",
  paper2: "#F3EEE1",
  paper3: "#E9E4D4",
  ink: "#1C1B19",
  green: "#0F3D2E",
  greenLight: "#16513E",
  brass: "#B8862C",
  brassLight: "#E0B868",
  rose: "#A23B2E",
  sage: "#3F6B4F",
  line: "#D8CFB9",
  lineSoft: "#E7E0CE",
  muted: "#7A6E52",
};

export const F = {
  display: "TiroTamil",
  displayItalic: "TiroTamilItalic",
  regular: "Inter",
  medium: "InterMedium",
  semibold: "InterSemiBold",
  bold: "InterBold",
};

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

// Indian numbering system (₹1,27,000)
export function inr(n: number, withSymbol = true): string {
  if (n === null || n === undefined || isNaN(n)) return withSymbol ? "₹0" : "0";
  const neg = n < 0;
  const abs = Math.abs(Math.round(n));
  const s = abs.toString();
  let out: string;
  if (s.length <= 3) out = s;
  else {
    const last3 = s.slice(-3);
    const rest = s.slice(0, -3);
    out = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3;
  }
  return (neg ? "-" : "") + (withSymbol ? "₹" : "") + out;
}

export function formatDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function todayISO(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${dd}`;
}
