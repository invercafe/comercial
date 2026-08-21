import { prisma } from "@/lib/prisma";
import { suggestLotUnidades } from "@/lib/contract-calculations";

/**
 * Generates the next sequential contract number as
 * `{4-digit running sequence}-{day}{month}{year}` (e.g. "0001-050826"), where
 * the sequence keeps counting up across all contracts ever created (parsed
 * from the highest existing prefix, not a plain row count, so it survives
 * deletions) and day/month/year (2-digit) reflect today's date.
 */
export async function generateContractNumber() {
  const contracts = await prisma.contract.findMany({
    select: { contractNumber: true },
  });
  const maxSeq = contracts.reduce((max, c) => {
    const match = c.contractNumber.match(/^(\d{4})-/);
    if (!match) return max;
    const n = parseInt(match[1], 10);
    return n > max ? n : max;
  }, 0);
  const seq = String(maxSeq + 1).padStart(4, "0");
  const now = new Date();
  const day = String(now.getDate()).padStart(2, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const year = String(now.getFullYear()).slice(-2);
  return `${seq}-${day}${month}${year}`;
}

/**
 * Keeps a contract's lot rows in sync with its current quantity
 * (FISICO) and additionalLotsFx (ADICIONAL), for contracts that already
 * have lots — e.g. after editing quantity. By default this only ever adds
 * missing rows; existing ones are never removed or renumbered, since that
 * could orphan fixations, ICO numbers, or PSS history already tied to them.
 *
 * FISICO lots each carry their own `unidades` (sacos), which can differ
 * lot to lot once a user redistributes them — so the top-up path assumes
 * no uniform container size and only fills the shortfall between what's
 * already assigned to existing lots and the contract's total quantity.
 *
 * When `repartition` is true (the per-container size changed, e.g. kg por
 * unidad or unidades por contenedor were edited) and none of the FISICO
 * lots have a fixation, ICO number, or PSS shipment yet, the FISICO rows
 * are instead fully deleted and rebuilt against the new container size —
 * since nothing real-world is tied to them, there's nothing to orphan.
 * ADICIONAL lots get the same treatment only when they're all untouched
 * too; otherwise they're left exactly as they are (still just topped up).
 */
export async function reconcileContractLots(
  contractId: string,
  { repartition = false }: { repartition?: boolean } = {}
) {
  const contract = await prisma.contract.findUniqueOrThrow({
    where: { id: contractId },
    include: { lots: { include: { fixations: true, pssShipments: true } } },
  });

  if (contract.lots.length === 0) return;

  const isTouched = (lot: (typeof contract.lots)[number]) =>
    lot.fixations.length > 0 || lot.pssShipments.length > 0 || Boolean(lot.icoLotNumber);

  const fisicoLots = contract.lots.filter((l) => l.type === "FISICO");
  const adicionalLots = contract.lots.filter((l) => l.type === "ADICIONAL");
  const fisicoAllUntouched = fisicoLots.every((l) => !isTouched(l));
  const adicionalAllUntouched = adicionalLots.every((l) => !isTouched(l));

  const targetAdicional =
    contract.priceType === "DIFERENCIAL" ? Math.round(contract.additionalLotsFx ?? 0) : 0;

  const removedLotIds: string[] = [];
  const newLots: { contractId: string; lotNumber: number; type: string; unidades?: number }[] = [];

  if (repartition && fisicoAllUntouched) {
    const containerSize =
      contract.unidadesPorContenedor && contract.unidadesPorContenedor > 0
        ? contract.unidadesPorContenedor
        : suggestLotUnidades(contract.kgPerUnit);

    removedLotIds.push(...fisicoLots.map((l) => l.id));
    let remaining = contract.quantity;
    let nextNumber = 1;
    while (remaining > 1e-6) {
      const unidades = containerSize > 0 ? Math.min(containerSize, remaining) : remaining;
      newLots.push({ contractId, lotNumber: nextNumber++, type: "FISICO", unidades });
      remaining -= unidades;
    }

    if (adicionalAllUntouched) {
      removedLotIds.push(...adicionalLots.map((l) => l.id));
      for (let i = 0; i < targetAdicional; i++) {
        newLots.push({ contractId, lotNumber: nextNumber++, type: "ADICIONAL" });
      }
    } else {
      nextNumber = Math.max(nextNumber, ...adicionalLots.map((l) => l.lotNumber + 1));
      if (targetAdicional > adicionalLots.length) {
        for (let i = 0; i < targetAdicional - adicionalLots.length; i++) {
          newLots.push({ contractId, lotNumber: nextNumber++, type: "ADICIONAL" });
        }
      }
    }
  } else {
    const fisicoShortfall =
      contract.quantity - fisicoLots.reduce((sum, l) => sum + (l.unidades ?? 0), 0);
    let nextNumber = Math.max(0, ...contract.lots.map((l) => l.lotNumber)) + 1;

    if (fisicoShortfall > 1e-6) {
      const standardLot = suggestLotUnidades(contract.kgPerUnit);
      let remaining = fisicoShortfall;
      while (remaining > 1e-6) {
        const unidades = standardLot > 0 ? Math.min(standardLot, remaining) : remaining;
        newLots.push({ contractId, lotNumber: nextNumber++, type: "FISICO", unidades });
        remaining -= unidades;
      }
    }
    if (targetAdicional > adicionalLots.length) {
      for (let i = 0; i < targetAdicional - adicionalLots.length; i++) {
        newLots.push({ contractId, lotNumber: nextNumber++, type: "ADICIONAL" });
      }
    }
  }

  await prisma.$transaction([
    ...removedLotIds.map((lotId) => prisma.contractLot.delete({ where: { id: lotId } })),
    ...(newLots.length > 0 ? [prisma.contractLot.createMany({ data: newLots })] : []),
  ]);

  return { added: newLots.length, removed: removedLotIds.length };
}

export async function recomputeContractStatus(contractId: string) {
  const contract = await prisma.contract.findUniqueOrThrow({
    where: { id: contractId },
    include: { fixations: true, lots: true },
  });

  let newStatus: "FIJADO" | "FIJADO_PARCIAL" | "PENDIENTE_FIJACION";

  if (contract.lots.length > 0) {
    const fixedLots = contract.fixations.filter(
      (f) => f.lotId && f.approvalStatus === "APROBADO"
    ).length;

    newStatus =
      fixedLots >= contract.lots.length
        ? "FIJADO"
        : fixedLots > 0
          ? "FIJADO_PARCIAL"
          : "PENDIENTE_FIJACION";
  } else {
    const approvedFixedQuantity = contract.fixations
      .filter((f) => f.approvalStatus === "APROBADO")
      .reduce((sum, f) => sum + f.fixedQuantity, 0);

    newStatus =
      approvedFixedQuantity >= contract.quantity - 1e-6
        ? "FIJADO"
        : approvedFixedQuantity > 0
          ? "FIJADO_PARCIAL"
          : "PENDIENTE_FIJACION";
  }

  await prisma.contract.update({
    where: { id: contractId },
    data: { status: newStatus },
  });

  return { status: newStatus };
}
