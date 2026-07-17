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

export function calculateContainerCount(params: {
  quantity: number;
  unidadesPorContenedor?: number | null;
}) {
  if (!params.unidadesPorContenedor || params.unidadesPorContenedor <= 0) return null;
  return params.quantity / params.unidadesPorContenedor;
}

/**
 * kg of physical coffee represented by an approved fixation. Lot fixations
 * carry fixedQuantity=1 (one lot), so they need the contract's container size
 * to convert to kg; additional (non-physical) lots contribute 0 kg.
 */
export function calculateFixationKg(
  fixation: { fixedQuantity: number; lotId: string | null; lot?: { type: string } | null },
  contract: { kgPerUnit: number; unidadesPorContenedor: number | null }
) {
  if (fixation.lotId) {
    if (fixation.lot?.type !== "FISICO") return 0;
    return (contract.unidadesPorContenedor ?? 0) * contract.kgPerUnit;
  }
  return fixation.fixedQuantity * contract.kgPerUnit;
}

/**
 * Rolls up per-lot PSS (preshipment sample) tracking into a single read-only
 * status for a contract, in priority order: rejected > awaiting approval >
 * awaiting shipment > approved > not applicable (no lot requires PSS).
 */
export function summarizePssStatus(
  lots: { pssRequired: boolean; pssSentDate: Date | null; pssApprovalStatus: string | null }[]
) {
  const required = lots.filter((l) => l.pssRequired);
  if (required.length === 0) return { label: "No aplica", tone: "neutral" as const };

  if (required.some((l) => l.pssApprovalStatus === "RECHAZADO")) {
    return { label: "Rechazada", tone: "red" as const };
  }
  if (required.some((l) => l.pssSentDate && !l.pssApprovalStatus)) {
    return { label: "Pendiente aprobación", tone: "amber" as const };
  }
  if (required.some((l) => !l.pssSentDate)) {
    return { label: "Por enviar", tone: "amber" as const };
  }
  return { label: "Aprobada", tone: "green" as const };
}
