export const LIST_CATEGORIES: { category: string; label: string }[] = [
  { category: "CLIENTE", label: "Cliente" },
  { category: "CLIENTE_FINAL", label: "Cliente final" },
  { category: "BROKER", label: "Broker" },
  { category: "KG_PER_UNIT", label: "Kg por unidad" },
  { category: "PACKING_TYPE", label: "Tipo de empaque" },
  { category: "ADDITIONAL_PACKING", label: "Empaque adicional" },
  { category: "QUALITY", label: "Calidad" },
  { category: "CERT", label: "Certificación" },
  { category: "CERT_GROUP", label: "Grupo de certificación" },
  { category: "SHIPPING_HALF", label: "Quincena de embarque" },
  { category: "PORT", label: "Puerto" },
  { category: "BANCO", label: "Banco" },
];

// La posición de futuro y el mes de embarque ya no se administran aquí: se
// calculan solos según la fecha (ver src/lib/futures.ts y
// src/lib/shipping-months.ts), así que el resto de categorías solo
// necesitan orden alfabético.
export function sortListOptionValues(_category: string, values: string[]): string[] {
  return [...values].sort((a, b) => a.localeCompare(b));
}
