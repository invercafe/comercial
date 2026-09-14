import { prisma } from "@/lib/prisma";
import { estimateLotUsdValue } from "@/lib/contract-calculations";
import { ForwardsManager } from "@/components/forms/forwards-manager";

export default async function TreasuryPage() {
  const contracts = await prisma.contract.findMany({
    where: {
      priceType: "DIFERENCIAL",
      status: { not: "CANCELADO" },
      lots: { some: { type: "FISICO" } },
    },
    include: {
      lots: {
        where: { type: "FISICO" },
        orderBy: { lotNumber: "asc" },
        include: {
          fixations: { where: { approvalStatus: "APROBADO" } },
          forwards: true,
        },
      },
    },
    orderBy: { contractDate: "desc" },
  });

  return (
    <ForwardsManager
      contracts={contracts.map((contract) => ({
        id: contract.id,
        contractNumber: contract.contractNumber,
        buyerRef: contract.buyerRef,
        client: contract.client,
        kgPerUnit: contract.kgPerUnit,
        contractPrice: contract.price,
        lots: contract.lots.map((lot) => {
          const fixation = lot.fixations[0] ?? null;
          return {
            id: lot.id,
            lotNumber: lot.lotNumber,
            icoLotNumber: lot.icoLotNumber,
            unidades: lot.unidades,
            fixation: fixation
              ? {
                  id: fixation.id,
                  fixedPrice: fixation.fixedPrice,
                  fixedDate: fixation.fixedDate.toISOString().slice(0, 10),
                }
              : null,
            suggestedUsd: fixation
              ? estimateLotUsdValue(lot, contract, fixation.fixedPrice)
              : null,
            forwards: lot.forwards.map((f) => ({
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
              estimatedNyPrice: f.estimatedNyPrice,
              previousForwardId: f.previousForwardId,
            })),
          };
        }),
      }))}
    />
  );
}
