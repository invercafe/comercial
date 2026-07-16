import { prisma } from "@/lib/prisma";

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
