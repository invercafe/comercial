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

const SHIPPING_MONTH_ABBR = [
  "jan", "feb", "mar", "apr", "may", "jun",
  "jul", "aug", "sep", "oct", "nov", "dec",
];

/**
 * Suggests the futures position a shipment should fix against: the nearest
 * NY delivery month (Mar/Jul/Sep/Dec — May is skipped, it's rarely used to
 * hedge) that trades on or after the shipping month.
 * Dec/Jan/Feb ship against Mar, Mar-Jun against Jul, Jul-Aug against Sep,
 * Sep-Oct-Nov against Dec. Takes a shipping-month value from
 * `getShippingMonths()` (e.g. "Dec 26") and returns a futures value from
 * `getFuturePositions()` (e.g. "mar-h27").
 */
export function suggestFuturePosition(shippingMonth: string): string {
  const match = shippingMonth?.match(/^([A-Za-z]{3})\s+(\d{2})$/);
  if (!match) return "";

  const monthIndex = SHIPPING_MONTH_ABBR.indexOf(match[1].toLowerCase());
  if (monthIndex === -1) return "";
  const year = parseInt(match[2], 10);

  const target =
    monthIndex === 11
      ? { abbr: "mar", code: "h", yearOffset: 1 } // Dec ships against next year's March
      : monthIndex <= 1
        ? { abbr: "mar", code: "h", yearOffset: 0 } // Jan, Feb
        : monthIndex <= 5
          ? { abbr: "jul", code: "n", yearOffset: 0 } // Mar-Jun
          : monthIndex <= 7
            ? { abbr: "sep", code: "u", yearOffset: 0 } // Jul, Aug
            : { abbr: "dec", code: "z", yearOffset: 0 }; // Sep, Oct, Nov

  const yy = String((year + target.yearOffset) % 100).padStart(2, "0");
  return `${target.abbr}-${target.code}${yy}`;
}
