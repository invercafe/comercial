import { prisma } from "@/lib/prisma";
import { estimateFixationUsdValue } from "@/lib/contract-calculations";
import { ForwardsManager } from "@/components/forms/forwards-manager";

export default async function TreasuryPage() {
  const contracts = await prisma.contract.findMany({
    where: { fixations: { some: { approvalStatus: "APROBADO" } } },
    include: {
      fixations: {
        where: { approvalStatus: "APROBADO" },
        orderBy: { fixedDate: "asc" },
        include: { lot: true, forwards: true },
      },
    },
    orderBy: { contractDate: "desc" },
  });

  return (
    <ForwardsManager
      contracts={contracts.map((contract) => ({
        id: contract.id,
        contractNumber: contract.contractNumber,
        client: contract.client,
        fixations: contract.fixations.map((fixation) => ({
          id: fixation.id,
          fixedQuantity: fixation.fixedQuantity,
          fixedPrice: fixation.fixedPrice,
          fixedDate: fixation.fixedDate.toISOString().slice(0, 10),
          lotNumber: fixation.lot?.lotNumber ?? null,
          lotType: fixation.lot?.type ?? null,
          icoLotNumber: fixation.lot?.icoLotNumber ?? null,
          suggestedUsd: estimateFixationUsdValue(fixation, contract),
          forwards: fixation.forwards.map((f) => ({
            id: f.id,
            status: f.status,
            bank: f.bank,
            deliveryType: f.deliveryType,
            referenceNumber: f.referenceNumber,
            tradeDate: f.tradeDate.toISOString().slice(0, 10),
            maturityDate: f.maturityDate.toISOString().slice(0, 10),
            notionalUsd: f.notionalUsd,
            spotRate: f.spotRate,
            forwardPoints: f.forwardPoints,
            allInRate: f.allInRate,
            settlementDate: f.settlementDate ? f.settlementDate.toISOString().slice(0, 10) : null,
            settlementRate: f.settlementRate,
            previousForwardId: f.previousForwardId,
          })),
        })),
      }))}
    />
  );
}
