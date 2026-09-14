import { prisma } from "@/lib/prisma";
import { LogisticsManager } from "@/components/forms/logistics-manager";

export default async function LogisticaPage() {
  const contracts = await prisma.contract.findMany({
    where: {
      lots: {
        some: { type: "FISICO", shippingInstructions: { some: { active: true } } },
      },
    },
    include: {
      lots: {
        where: { type: "FISICO", shippingInstructions: { some: { active: true } } },
        orderBy: { lotNumber: "asc" },
        include: {
          logisticsEvidence: { orderBy: { registeredAt: "asc" }, include: { registeredBy: true } },
        },
      },
    },
    orderBy: { contractDate: "desc" },
  });

  return (
    <LogisticsManager
      contracts={contracts.map((contract) => ({
        id: contract.id,
        contractNumber: contract.contractNumber,
        clientName: contract.client,
        status: contract.status,
        lots: contract.lots.map((lot) => ({
          id: lot.id,
          lotNumber: lot.lotNumber,
          logisticsStatus: lot.logisticsStatus,
          fechaEnvioPuerto: lot.fechaEnvioPuerto ? lot.fechaEnvioPuerto.toISOString().slice(0, 10) : null,
          fechaZarpe: lot.fechaZarpe ? lot.fechaZarpe.toISOString().slice(0, 10) : null,
          fechaCierreDocumental: lot.fechaCierreDocumental
            ? lot.fechaCierreDocumental.toISOString().slice(0, 10)
            : null,
          evidence: lot.logisticsEvidence.map((e) => ({
            id: e.id,
            stage: e.stage,
            fileUrl: e.fileUrl,
            fileName: e.fileName,
            textContent: e.textContent,
            registeredAt: e.registeredAt.toISOString().slice(0, 10),
            registeredByName: e.registeredBy.name,
            active: e.active,
          })),
        })),
      }))}
    />
  );
}
