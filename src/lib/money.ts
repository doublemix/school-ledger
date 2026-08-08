/** Convert cents (integer) to a display string like "$12.50" */
export function formatCents(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

/** Convert a dollar string like "12.50" to integer cents */
export function dollarsToCents(dollars: string): number {
  return Math.round(parseFloat(dollars) * 100);
}

/** Format an ISO date string YYYY-MM-DD to a readable date */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Today as YYYY-MM-DD */
export function todayISO(): string {
  return new Date().toISOString().split("T")[0];
}
