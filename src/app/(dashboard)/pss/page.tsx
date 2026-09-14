import { prisma } from "@/lib/prisma";
import { PssBulkManager } from "@/components/forms/pss-bulk-manager";

export default async function PssPage() {
  const contracts = await prisma.contract.findMany({
    where: { lots: { some: { type: "FISICO" } } },
    include: {
      lots: {
        where: { type: "FISICO" },
        orderBy: { lotNumber: "asc" },
        include: {
          pssShipments: { orderBy: { createdAt: "asc" } },
          shippingInstructions: { orderBy: { receivedAt: "asc" }, include: { receivedBy: true } },
        },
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
        status: contract.status,
        lots: contract.lots.map((lot) => ({
          id: lot.id,
          lotNumber: lot.lotNumber,
          icoLotNumber: lot.icoLotNumber,
          icoCoffeeYear: lot.icoCoffeeYear,
          pssShipments: lot.pssShipments.map((s) => ({
            id: s.id,
            sentDate: s.sentDate.toISOString().slice(0, 10),
            dhlTracking: s.dhlTracking,
            approvalStatus: s.approvalStatus,
            approvalDate: s.approvalDate ? s.approvalDate.toISOString().slice(0, 10) : null,
            active: s.active,
          })),
          shippingInstructions: lot.shippingInstructions.map((si) => ({
            id: si.id,
            fileUrl: si.fileUrl,
            fileName: si.fileName,
            textContent: si.textContent,
            receivedAt: si.receivedAt.toISOString().slice(0, 10),
            receivedByName: si.receivedBy.name,
            active: si.active,
          })),
        })),
      }))}
    />
  );
}
