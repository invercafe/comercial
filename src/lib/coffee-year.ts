/**
 * ICO coffee year runs 1 Oct - 30 Sep. Returns a label like "2025-2026"
 * for a date falling in that cycle.
 */
export function getCoffeeYear(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth(); // 0 = Jan, 9 = Oct
  const startYear = month >= 9 ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
}

export function formatIcoLotNumber(n: number): string {
  return String(n).padStart(5, "0");
}
