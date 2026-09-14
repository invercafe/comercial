export function calculateContractTotals(params: {
  quantity: number;
  kgPerUnit: number;
  additionalLotsFx?: number | null;
}) {
  const totalKg = params.quantity * params.kgPerUnit;
  const equiBags70kg = totalKg / 70;
  const equiLots275Bags = equiBags70kg / 275;
  const total275BagsPfLots = equiLots275Bags + (params.additionalLotsFx ?? 0);

  return { totalKg, equiBags70kg, equiLots275Bags, total275BagsPfLots };
}

/** Signed cents/lb display for a differential price (e.g. "+5.00" or "-3.25"), so it reads at a glance as above or below the NY futures reference. */
export function formatDiferencial(price: number) {
  const sign = price >= 0 ? "+" : "-";
  return `${sign}${Math.abs(price).toFixed(2)}`;
}

/** True if a price has at most 2 decimal digits (the "000.00" format the UI enforces on price fields). */
export function hasAtMostTwoDecimals(value: number) {
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

export function calculateContainerCount(params: {
  quantity: number;
  unidadesPorContenedor?: number | null;
}) {
  if (!params.unidadesPorContenedor || params.unidadesPorContenedor <= 0) return null;
  return params.quantity / params.unidadesPorContenedor;
}

/** Standard 20ft container fill for coffee: ~275 sacos de 70kg. */
export const STANDARD_LOT_KG = 19250;

/** Max gross weight per container size, used to block over-weight lot distributions. */
export const CONTAINER_KG_LIMITS: Record<string, number> = { "20": 21000, "40": 27500 };

/** Suggested sacos/unidades for a single lot so it lands around STANDARD_LOT_KG. */
export function suggestLotUnidades(kgPerUnit: number) {
  if (!kgPerUnit || kgPerUnit <= 0) return 0;
  return STANDARD_LOT_KG / kgPerUnit;
}

/**
 * kg of physical coffee represented by an approved fixation. Lot fixations
 * carry fixedQuantity=1 (one lot), so they're converted to kg using that
 * lot's own `unidades` (sacos), since lots can have different sizes once
 * redistributed; additional (non-physical) lots contribute 0 kg.
 */
export function calculateFixationKg(
  fixation: {
    fixedQuantity: number;
    lotId: string | null;
    lot?: { type: string; unidades: number | null } | null;
  },
  contract: { kgPerUnit: number; unidadesPorContenedor: number | null }
) {
  if (fixation.lotId) {
    if (fixation.lot?.type !== "FISICO") return 0;
    return (fixation.lot.unidades ?? contract.unidadesPorContenedor ?? 0) * contract.kgPerUnit;
  }
  return fixation.fixedQuantity * contract.kgPerUnit;
}

export const LB_PER_KG = 2.2046226218;

/**
 * Suggested (editable) USD notional for hedging a fixation: the kg it covers,
 * converted to lb, times the total price per lb actually invoiced — which for
 * a DIFERENCIAL contract is the NY fix (fixedPrice) plus the contract's
 * differential, not the fix alone.
 */
export function estimateFixationUsdValue(
  fixation: Parameters<typeof calculateFixationKg>[0] & { fixedPrice: number },
  contract: Parameters<typeof calculateFixationKg>[1] & { priceType: string; price: number }
) {
  const kg = calculateFixationKg(fixation, contract);
  const pricePerLb =
    contract.priceType === "DIFERENCIAL" ? fixation.fixedPrice + contract.price : fixation.fixedPrice;
  return (kg * LB_PER_KG * pricePerLb) / 100;
}

/**
 * Same idea as estimateFixationUsdValue, but for a lot that hasn't been
 * fixed against NY yet — nyPrice is a manually entered market estimate
 * instead of a real Fixation.fixedPrice.
 */
export function estimateLotUsdValue(
  lot: { unidades: number | null },
  contract: { kgPerUnit: number; priceType: string; price: number },
  nyPrice: number
) {
  const kg = (lot.unidades ?? 0) * contract.kgPerUnit;
  const pricePerLb = contract.priceType === "DIFERENCIAL" ? nyPrice + contract.price : nyPrice;
  return (kg * LB_PER_KG * pricePerLb) / 100;
}

/**
 * All "vigente" forwards among a set — the ones nothing else claims as its
 * previousForwardId, i.e. the heads of each rollover chain. A lot can have
 * more than one independent active forward at once (e.g. an estimate-based
 * one registered before fixing, plus another registered after the real fix),
 * so this returns every head rather than assuming there's only one.
 */
export function activeForwards<T extends { id: string; previousForwardId: string | null }>(
  forwards: T[]
): T[] {
  return forwards.filter((f) => !forwards.some((other) => other.previousForwardId === f.id));
}

type PssLot = {
  type: string;
  pssShipments: { approvalStatus: string | null; active: boolean }[];
};

/**
 * Most recent shipment attempt for a lot's current PSS management — ignores
 * archived (active: false) shipments from a gestión that was anulada, since
 * those belong to history, not the lot's current status.
 */
function latestPssShipment(lot: PssLot) {
  const active = lot.pssShipments.filter((s) => s.active);
  return active.length > 0 ? active[active.length - 1] : null;
}

/**
 * Rolls up per-lot PSS (preshipment sample) tracking into a single read-only
 * status, in priority order: rejected > awaiting approval > awaiting shipment
 * > approved > not applicable. Whether PSS applies at all comes from the
 * contract (pssRequired); only its physical (FISICO) lots are considered.
 * Each lot's status is driven by its latest shipment attempt — pssShipments
 * must be ordered oldest-first so the last entry is the most recent one.
 */
export function summarizePssStatus(pssRequired: boolean, lots: PssLot[]) {
  if (!pssRequired) return { label: "No aplica", tone: "neutral" as const };
  const fisicoLots = lots.filter((l) => l.type === "FISICO");
  if (fisicoLots.length === 0) return { label: "No aplica", tone: "neutral" as const };

  if (fisicoLots.some((l) => latestPssShipment(l)?.approvalStatus === "RECHAZADO")) {
    return { label: "Rechazada", tone: "red" as const };
  }
  if (
    fisicoLots.some((l) => {
      const latest = latestPssShipment(l);
      return latest !== null && !latest.approvalStatus;
    })
  ) {
    return { label: "Pendiente aprobación", tone: "amber" as const };
  }
  if (fisicoLots.some((l) => latestPssShipment(l) === null)) {
    return { label: "Por enviar", tone: "amber" as const };
  }
  return { label: "Aprobada", tone: "green" as const };
}

/**
 * Collapses the underlying contract status into the states the Estado
 * column shows: Anulado (gray, un contrato dado de baja) tiene prioridad
 * sobre cualquier otra cosa; luego Fijado (green), Fijado parcial (orange),
 * y todo lo demás — no aprobado, sin fijaciones — como Sin fijar (red).
 */
export function displayContractStatus(status: string) {
  if (status === "CANCELADO") return { label: "Anulado", variant: "gray" as const };
  if (status === "FIJADO") return { label: "Fijado", variant: "green" as const };
  if (status === "FIJADO_PARCIAL") return { label: "Fijado parcial", variant: "orange" as const };
  return { label: "Sin fijar", variant: "red" as const };
}

/**
 * Estado del ciclo de firma de un contrato: sin documento aún, enviado al
 * cliente para que firme, ya firmado por el cliente (falta contrafirmar) y
 * completado (firmado por ambas partes y enviado de vuelta).
 */
export function displaySignatureStatus(status: string) {
  if (status === "COMPLETADO") return { label: "Completado", variant: "green" as const };
  if (status === "FIRMADO_CLIENTE")
    return { label: "Firmado por cliente", variant: "blue" as const };
  if (status === "ENVIADO_CLIENTE")
    return { label: "Enviado al cliente", variant: "orange" as const };
  return { label: "Pendiente", variant: "gray" as const };
}

/** Orden estricto del proceso logístico posterior a la SI — gobierna qué etapa puede seguir. */
export const LOGISTICS_STAGES = [
  "TIENE_BOOKING",
  "ASIGNADO",
  "PROGRAMADO",
  "DESPACHADO",
  "TIENE_DOCS",
] as const;

export type LogisticsStage = (typeof LOGISTICS_STAGES)[number];

/** La etapa que sigue a `current` (o "TIENE_BOOKING" si aún no hay ninguna), o null si ya está en la última. */
export function nextLogisticsStage(current: LogisticsStage | null): LogisticsStage | null {
  if (current === null) return LOGISTICS_STAGES[0];
  const index = LOGISTICS_STAGES.indexOf(current);
  return LOGISTICS_STAGES[index + 1] ?? null;
}

/** La etapa anterior a `current`, o null si `current` es la primera o ya no hay ninguna. */
export function previousLogisticsStage(current: LogisticsStage | null): LogisticsStage | null {
  if (current === null) return null;
  const index = LOGISTICS_STAGES.indexOf(current);
  return index > 0 ? LOGISTICS_STAGES[index - 1] : null;
}

const LOGISTICS_STAGE_LABELS: Record<LogisticsStage, string> = {
  TIENE_BOOKING: "Tiene booking",
  ASIGNADO: "Asignado",
  PROGRAMADO: "Programado",
  DESPACHADO: "Despachado",
  TIENE_DOCS: "Tiene docs",
};

export function displayLogisticsStatus(status: LogisticsStage | null) {
  if (!status) return { label: "Sin iniciar", variant: "gray" as const };
  if (status === "TIENE_DOCS") return { label: LOGISTICS_STAGE_LABELS[status], variant: "green" as const };
  return { label: LOGISTICS_STAGE_LABELS[status], variant: "orange" as const };
}

type SiLot = { type: string; shippingInstructions: { active: boolean }[] };

/**
 * Rollup de SI a nivel de contrato: verde solo si TODOS los lotes físicos
 * tienen una SI activa, rojo si falta alguno — mismo criterio de
 * "todo o nada" que summarizePssStatus usa para "Aprobada".
 */
export function summarizeSiStatus(lots: SiLot[]) {
  const fisicoLots = lots.filter((l) => l.type === "FISICO");
  if (fisicoLots.length === 0) return { label: "No aplica", tone: "neutral" as const };
  const allHaveSi = fisicoLots.every((l) => l.shippingInstructions.some((si) => si.active));
  return allHaveSi
    ? { label: "Con SI", tone: "green" as const }
    : { label: "Sin SI", tone: "red" as const };
}

export function displayDocumentKind(kind: string) {
  if (kind === "BORRADOR") return "Borrador";
  if (kind === "FIRMADO_CLIENTE") return "Firmado por cliente";
  if (kind === "FIRMADO_FINAL") return "Firmado final (ambas partes)";
  return "Otro";
}
