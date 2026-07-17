import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ContractApprovalActions } from "@/components/forms/contract-approval-actions";
import { FixationApprovalActions } from "@/components/forms/fixation-approval-actions";

export default async function AprobacionesPage() {
  const [pendingContracts, pendingFixations] = await Promise.all([
    prisma.contract.findMany({
      where: { approvalStatus: "PENDIENTE" },
      include: { client: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.fixation.findMany({
      where: { approvalStatus: "PENDIENTE" },
      include: { contract: { include: { client: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold text-neutral-900">Aprobaciones pendientes</h1>

      <Card>
        <CardHeader>
          <CardTitle>Contratos ({pendingContracts.length})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {pendingContracts.length === 0 ? (
            <p className="text-sm text-neutral-400">No hay contratos pendientes.</p>
          ) : (
            pendingContracts.map((c) => (
              <div key={c.id} className="rounded-lg border border-neutral-200 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <Link href={`/contratos/${c.id}`} className="text-blue-600 hover:underline">
                      {c.contractNumber}
                    </Link>
                    <p className="text-sm text-neutral-500">
                      {c.client.name} · {c.quality || "Sin calidad"} · {c.quantity} unidades ×{" "}
                      {c.kgPerUnit} kg
                    </p>
                  </div>
                </div>
                <ContractApprovalActions contractId={c.id} />
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Fijaciones ({pendingFixations.length})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {pendingFixations.length === 0 ? (
            <p className="text-sm text-neutral-400">No hay fijaciones pendientes.</p>
          ) : (
            pendingFixations.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between rounded-lg border border-neutral-200 p-3"
              >
                <div>
                  <Link
                    href={`/contratos/${f.contract.id}`}
                    className="text-blue-600 hover:underline"
                  >
                    {f.contract.contractNumber}
                  </Link>
                  <p className="text-sm text-neutral-500">
                    {f.contract.client.name} · {f.fixedQuantity} unidades a{" "}
                    {f.fixedPrice.toFixed(2)} usd cents/lb
                  </p>
                </div>
                <FixationApprovalActions contractId={f.contract.id} fixationId={f.id} />
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
