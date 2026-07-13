import { prisma } from "@/lib/prisma";

export async function recomputeContractStatus(contractId: string) {
  const contract = await prisma.contract.findUniqueOrThrow({
    where: { id: contractId },
    include: { fixations: true },
  });

  const approvedFixedQuantity = contract.fixations
    .filter((f) => f.approvalStatus === "APROBADO")
    .reduce((sum, f) => sum + f.fixedQuantity, 0);

  const newStatus =
    approvedFixedQuantity >= contract.quantity - 1e-6
      ? "FIJADO"
      : approvedFixedQuantity > 0
        ? "FIJADO_PARCIAL"
        : "PENDIENTE_FIJACION";

  await prisma.contract.update({
    where: { id: contractId },
    data: { status: newStatus },
  });

  return { approvedFixedQuantity, status: newStatus };
}
