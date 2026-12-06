// Plain formatting. No em dashes, no jargon.

/** $1,234.56 or $0.001234 for tiny prices. */
export function fmtPrice(price: number): string {
  if (price >= 1000) {
    return "$" + price.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  if (price >= 1) {
    return "$" + price.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  }
  if (price >= 0.01) {
    return "$" + price.toFixed(4);
  }
  return "$" + price.toFixed(6);
}

/** +23.4% or -12.1%. */
export function fmtPct(pct: number): string {
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

/** 2.3x or 0.4x. */
export function fmtMultiple(changePct: number): string {
  const mult = 1 + changePct / 100;
  return `${mult.toFixed(2)}x`;
}

/** Dec 6, 2026. */
export function fmtDate(ms: number): string {
  return new Date(ms).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** 3d ago, 2mo ago, 1y ago. */
export function fmtAge(ms: number): string {
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(mins, 1)}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

/** 2 minutes ago, just now. For price freshness. */
export function fmtFreshness(fetchedAt: number): string {
  const diff = Date.now() - fetchedAt;
  if (diff < 60_000) return "just now";
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ago`;
}
