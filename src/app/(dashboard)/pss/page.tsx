import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LotPssTracker } from "@/components/forms/lot-pss-tracker";

export default async function PssPage() {
  const contracts = await prisma.contract.findMany({
    where: { lots: { some: { type: "FISICO" } } },
    include: {
      client: true,
      lots: {
        where: { type: "FISICO" },
        orderBy: { lotNumber: "asc" },
        include: { pssShipments: { orderBy: { createdAt: "asc" } } },
      },
    },
    orderBy: { contractDate: "desc" },
  });

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">PSS</h1>
        <p className="text-sm text-neutral-500">
          Trazabilidad de muestras de preembarque (preshipment sample) por contenedor/lote
          físico.
        </p>
      </div>

      {contracts.length === 0 ? (
        <p className="text-sm text-neutral-400">
          No hay contratos con lotes físicos todavía.
        </p>
      ) : (
        contracts.map((contract) => (
          <Card key={contract.id}>
            <CardHeader>
              <CardTitle>
                <Link
                  href={`/contratos/${contract.id}`}
                  className="text-blue-600 hover:underline"
                >
                  {contract.contractNumber}
                </Link>{" "}
                <span className="font-normal text-neutral-500">
                  — {contract.client.name}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-neutral-500">
                  <tr>
                    <th className="px-4 pb-2 font-medium">Lote</th>
                    <th className="px-4 pb-2 font-medium">Nº ICO</th>
                    <th className="px-4 pb-2 font-medium">Calidad</th>
                    <th className="px-4 pb-2 font-medium">Requiere PSS</th>
                    <th className="px-4 pb-2 font-medium">Gramos muestra</th>
                    <th className="px-4 pb-2 font-medium">Envío</th>
                    <th className="px-4 pb-2 font-medium">Guía DHL</th>
                    <th className="px-4 pb-2 font-medium">Aprobación</th>
                  </tr>
                </thead>
                <tbody>
                  {contract.lots.map((lot) => (
                    <tr key={lot.id} className="border-t border-neutral-100">
                      <td className="px-4 py-2 text-neutral-900">#{lot.lotNumber}</td>
                      <td className="px-4 py-2 font-mono text-xs text-neutral-500">
                        {lot.icoLotNumber || "—"}
                      </td>
                      <td className="px-4 py-2 text-neutral-600">{contract.quality || "—"}</td>
                      <LotPssTracker
                        contractId={contract.id}
                        lotId={lot.id}
                        pssRequired={contract.pssRequired}
                        pssGrams={contract.pssGrams}
                        shipments={lot.pssShipments.map((s) => ({
                          id: s.id,
                          sentDate: s.sentDate.toISOString().slice(0, 10),
                          dhlTracking: s.dhlTracking,
                          approvalStatus: s.approvalStatus,
                          approvalDate: s.approvalDate
                            ? s.approvalDate.toISOString().slice(0, 10)
                            : null,
                        }))}
                      />
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
