import { prisma } from "@/lib/prisma";
import { PssBulkManager } from "@/components/forms/pss-bulk-manager";

export default async function PssPage() {
  const contracts = await prisma.contract.findMany({
    where: { lots: { some: { type: "FISICO" } } },
    include: {
      lots: {
        where: { type: "FISICO" },
        orderBy: { lotNumber: "asc" },
        include: { pssShipments: { orderBy: { createdAt: "asc" } } },
      },
    },
    orderBy: { contractDate: "desc" },
  });

  return (
    <PssBulkManager
      contracts={contracts.map((contract) => ({
        id: contract.id,
        contractNumber: contract.contractNumber,
        clientName: contract.client,
        quality: contract.quality,
        pssRequired: contract.pssRequired,
        pssGrams: contract.pssGrams,
        lots: contract.lots.map((lot) => ({
          id: lot.id,
          lotNumber: lot.lotNumber,
          icoLotNumber: lot.icoLotNumber,
          pssShipments: lot.pssShipments.map((s) => ({
            id: s.id,
            sentDate: s.sentDate.toISOString().slice(0, 10),
            dhlTracking: s.dhlTracking,
            approvalStatus: s.approvalStatus,
            approvalDate: s.approvalDate ? s.approvalDate.toISOString().slice(0, 10) : null,
            active: s.active,
          })),
        })),
      }))}
    />
  );
}
