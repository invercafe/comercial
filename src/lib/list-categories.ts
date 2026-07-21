export const LIST_CATEGORIES: { category: string; label: string }[] = [
  { category: "BROKER", label: "Broker" },
  { category: "KG_PER_UNIT", label: "Kg por unidad" },
  { category: "PACKING_TYPE", label: "Tipo de empaque" },
  { category: "ADDITIONAL_PACKING", label: "Empaque adicional" },
  { category: "QUALITY", label: "Calidad" },
  { category: "CERT", label: "Certificación" },
  { category: "CERT_GROUP", label: "Grupo de certificación" },
  { category: "SHIPPING_MONTH", label: "Mes de embarque" },
  { category: "SHIPPING_HALF", label: "Quincena de embarque" },
  { category: "PORT", label: "Puerto" },
  { category: "FUTURE_POSITION", label: "Posición de futuro (NY KC)" },
];

/**
 * A few categories need a fixed display order instead of alphabetical
 * (e.g. futures delivery months in chronological order, not A→Z).
 */
const FIXED_ORDER: Record<string, string[]> = {
  FUTURE_POSITION: ["mar-kch", "may-kck", "jul-kcn", "sep-kcu", "dec-kcz"],
};

export function sortListOptionValues(category: string, values: string[]): string[] {
  const order = FIXED_ORDER[category];
  if (!order) return [...values].sort((a, b) => a.localeCompare(b));

  return [...values].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}
