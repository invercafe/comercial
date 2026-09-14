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

/**
 * "2025-2026" -> "25/26" — la numeración ICO se reinicia cada año cafetero
 * (1 oct), así que el mismo número puede repetirse en años distintos. Este
 * formato corto se muestra solo al pasar el mouse (title/tooltip) para no
 * ocupar espacio permanente en las tablas.
 */
export function shortCoffeeYear(icoCoffeeYear: string | null | undefined): string | null {
  if (!icoCoffeeYear) return null;
  const [start, end] = icoCoffeeYear.split("-");
  if (!start || !end) return icoCoffeeYear;
  return `${start.slice(-2)}/${end.slice(-2)}`;
}
