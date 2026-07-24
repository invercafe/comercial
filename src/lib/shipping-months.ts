const MONTH_ABBR = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/**
 * Shipping months from the current month through two years out, e.g.
 * { value: "Jan 26", label: "Jan 26" }. Unlike futures positions, every
 * calendar month is valid, so the window is contiguous (no gaps).
 */
export function getShippingMonths(referenceDate: Date = new Date()) {
  const start = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1);
  const end = new Date(referenceDate);
  end.setFullYear(end.getFullYear() + 2);

  const months: { value: string; label: string }[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    const yy = String(cursor.getFullYear() % 100).padStart(2, "0");
    const value = `${MONTH_ABBR[cursor.getMonth()]} ${yy}`;
    months.push({ value, label: value });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return months;
}
