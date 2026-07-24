const CYCLE_MONTHS: { month: number; abbr: string; code: string }[] = [
  { month: 2, abbr: "Mar", code: "h" },
  { month: 4, abbr: "May", code: "k" },
  { month: 6, abbr: "Jul", code: "n" },
  { month: 8, abbr: "Sep", code: "u" },
  { month: 11, abbr: "Dec", code: "z" },
];

/**
 * NY coffee futures only trade in five delivery months a year
 * (Mar/May/Jul/Sep/Dec). Returns the positions from the current month
 * through December of next year, e.g. { value: "dec-z27", label: "Dec-z27" }.
 * Sorted year first (current year's positions before next year's), and
 * Mar→May→Jul→Sep→Dec within each year.
 */
export function getFuturePositions(referenceDate: Date = new Date()) {
  const start = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1);
  const end = new Date(referenceDate.getFullYear() + 1, 11, 31);

  const positions: { value: string; label: string; cycleIndex: number; year: number }[] = [];
  for (let year = referenceDate.getFullYear(); year <= referenceDate.getFullYear() + 1; year++) {
    CYCLE_MONTHS.forEach(({ month, abbr, code }, cycleIndex) => {
      const date = new Date(year, month, 1);
      if (date >= start && date <= end) {
        const yy = String(year % 100).padStart(2, "0");
        positions.push({
          value: `${abbr.toLowerCase()}-${code}${yy}`,
          label: `${abbr}-${code}${yy}`,
          cycleIndex,
          year,
        });
      }
    });
  }

  positions.sort((a, b) => a.year - b.year || a.cycleIndex - b.cycleIndex);

  return positions.map(({ value, label }) => ({ value, label }));
}
