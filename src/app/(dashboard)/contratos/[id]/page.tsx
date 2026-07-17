import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { canApprove } from "@/lib/permissions";
import { calculateContractTotals, summarizePssStatus } from "@/lib/contract-calculations";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NewFixationForm } from "@/components/forms/new-fixation-form";
import { ContractApprovalActions } from "@/components/forms/contract-approval-actions";
import { FixationApprovalActions } from "@/components/forms/fixation-approval-actions";
import { LotFixationForm } from "@/components/forms/lot-fixation-form";
import { IcoLotNumberAssigner } from "@/components/forms/ico-lot-number-assigner";

const statusVariant: Record<string, "gray" | "blue" | "yellow" | "green"> = {
  REGISTRADO: "gray",
  PENDIENTE_FIJACION: "yellow",
  FIJADO_PARCIAL: "blue",
  FIJADO: "green",
  CANCELADO: "gray",
};

const approvalVariant: Record<string, "gray" | "yellow" | "green" | "red"> = {
  PENDIENTE: "yellow",
  APROBADO: "green",
  RECHAZADO: "red",
};

const pssVariant: Record<string, "gray" | "yellow" | "green" | "red"> = {
  neutral: "gray",
  amber: "yellow",
  green: "green",
  red: "red",
};

export default async function ContratoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  const userCanApprove = canApprove(session?.user?.role);

  const contract = await prisma.contract.findUnique({
    where: { id },
    include: {
      client: true,
      fixations: { orderBy: { fixedDate: "asc" } },
      lots: { include: { fixations: true }, orderBy: { lotNumber: "asc" } },
    },
  });

  if (!contract) notFound();

  const isDiferencial = contract.priceType === "DIFERENCIAL";
  const hasLots = contract.lots.length > 0;
  const approvedFixations = contract.fixations.filter((f) => f.approvalStatus === "APROBADO");
  const pendingFixations = contract.fixations.filter((f) => f.approvalStatus !== "APROBADO");

  const lotFixations = contract.lots.flatMap((l) => l.fixations);
  const approvedLotFixations = lotFixations.filter((f) => f.approvalStatus === "APROBADO");
  const weightedAverage =
    approvedLotFixations.length > 0
      ? approvedLotFixations.reduce((sum, f) => sum + f.fixedPrice, 0) /
        approvedLotFixations.length
      : null;
  const invoiceTotal = weightedAverage !== null ? weightedAverage + contract.price : null;

  const fixedQuantity = approvedFixations.reduce((sum, f) => sum + f.fixedQuantity, 0);
  const committed = contract.fixations
    .filter((f) => f.approvalStatus !== "RECHAZADO")
    .reduce((sum, f) => sum + f.fixedQuantity, 0);
  const remaining = contract.quantity - committed;

  const totals = calculateContractTotals({
    quantity: contract.quantity,
    kgPerUnit: contract.kgPerUnit,
    additionalLotsFx: contract.additionalLotsFx,
  });

  const pssStatus = summarizePssStatus(contract.pssRequired, contract.lots);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">
            {contract.contractNumber}
          </h1>
          <p className="text-sm text-neutral-500">{contract.client.name}</p>
        </div>
        <div className="flex gap-2">
          <Badge variant={approvalVariant[contract.approvalStatus]}>
            {contract.approvalStatus}
          </Badge>
          <Badge variant={statusVariant[contract.status]}>{contract.status}</Badge>
        </div>
      </div>

      {contract.approvalStatus === "PENDIENTE" && userCanApprove && (
        <ContractApprovalActions contractId={contract.id} />
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Calidad</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.quality || "—"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Cantidad</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.quantity} unidades × {contract.kgPerUnit} kg = {totals.totalKg.toLocaleString()} kg
            <br />
            <span className="text-neutral-500">
              ({totals.equiBags70kg.toFixed(1)} sacos de 70kg)
            </span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Precio</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.priceType === "FIJO" ? "Fijo" : "Diferencial"}: {contract.price} usd cents/lb
            {isDiferencial && contract.futurePosition && (
              <>
                <br />
                <span className="text-neutral-500">vs. NY KC {contract.futurePosition}</span>
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              {isDiferencial ? (hasLots ? "Lotes fijados / pendientes" : "Fijado / Pendiente") : "Empaque"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {isDiferencial
              ? hasLots
                ? `${approvedLotFixations.length} / ${contract.lots.length - approvedLotFixations.length}`
                : `${fixedQuantity} / ${remaining} unidades`
              : contract.packingType || "—"}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Certificación</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.cert || "—"} {contract.certGroup ? `(${contract.certGroup})` : ""}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Logística</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.port || "—"}
            {contract.shippingMonth && (
              <>
                {" "}
                · {contract.shippingMonth}
                {contract.shippingHalf ? ` (Q${contract.shippingHalf})` : ""}
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Broker</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            {contract.broker || "—"}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>PSS</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-neutral-900">
            <div className="flex flex-col gap-1.5">
              <Badge variant={pssVariant[pssStatus.tone]}>{pssStatus.label}</Badge>
              {contract.pssRequired && contract.pssGrams && (
                <span className="text-xs text-neutral-500">{contract.pssGrams} g</span>
              )}
              <Link href="/pss" className="text-xs text-blue-600 hover:underline">
                Gestionar en PSS →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {contract.pdfUrl && (
        <a
          href={contract.pdfUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-blue-600 hover:underline"
        >
          Ver PDF del contrato
        </a>
      )}

      {hasLots && (
        <>
          {isDiferencial && (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <Card>
                <CardHeader>
                  <CardTitle>Lotes fijados / pendientes</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-neutral-900">
                  {approvedLotFixations.length} /{" "}
                  {contract.lots.length - approvedLotFixations.length}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Promedio ponderado</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-neutral-900">
                  {weightedAverage !== null ? `${weightedAverage.toFixed(2)} usd cents/lb` : "—"}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Diferencial</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-neutral-900">
                  {contract.price} usd cents/lb
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Total factura</CardTitle>
                </CardHeader>
                <CardContent className="text-sm font-medium text-neutral-900">
                  {invoiceTotal !== null ? `${invoiceTotal.toFixed(2)} usd cents/lb` : "—"}
                </CardContent>
              </Card>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Lotes</CardTitle>
            </CardHeader>
            <CardContent>
              <table className="w-full text-sm">
                <thead className="text-left text-neutral-500">
                  <tr>
                    <th className="pb-2 font-medium">Lote</th>
                    <th className="pb-2 font-medium">Tipo</th>
                    <th className="pb-2 font-medium">Nº ICO</th>
                    <th className="pb-2 font-medium">PSS</th>
                    {isDiferencial && <th className="pb-2 font-medium">Estado</th>}
                    {isDiferencial && <th className="pb-2 font-medium">Acción</th>}
                  </tr>
                </thead>
                <tbody>
                  {contract.lots.map((lot) => {
                    const approved = lot.fixations.find((f) => f.approvalStatus === "APROBADO");
                    const pending = lot.fixations.find((f) => f.approvalStatus === "PENDIENTE");
                    return (
                      <tr key={lot.id} className="border-t border-neutral-100">
                        <td className="py-2 text-neutral-900">#{lot.lotNumber}</td>
                        <td className="py-2 text-neutral-600">
                          {lot.type === "FISICO" ? "Físico" : "Adicional"}
                        </td>
                        <td className="py-2">
                          {lot.type === "FISICO" ? (
                            <IcoLotNumberAssigner
                              contractId={contract.id}
                              lotId={lot.id}
                              icoLotNumber={lot.icoLotNumber}
                            />
                          ) : (
                            <span className="text-xs text-neutral-400">No aplica</span>
                          )}
                        </td>
                        <td className="py-2">
                          {lot.type !== "FISICO" ? (
                            <span className="text-xs text-neutral-400">No aplica</span>
                          ) : (
                            <Badge
                              variant={
                                pssVariant[summarizePssStatus(contract.pssRequired, [lot]).tone]
                              }
                            >
                              {summarizePssStatus(contract.pssRequired, [lot]).label}
                            </Badge>
                          )}
                        </td>
                        {isDiferencial && (
                          <td className="py-2 text-neutral-600">
                            {approved ? (
                              <Badge variant="green">Fijado a {approved.fixedPrice}</Badge>
                            ) : pending ? (
                              <Badge variant="yellow">Pendiente de aprobación</Badge>
                            ) : (
                              <Badge variant="gray">Sin fijar</Badge>
                            )}
                          </td>
                        )}
                        {isDiferencial && (
                          <td className="py-2">
                            {contract.approvalStatus !== "APROBADO" ? (
                              <span className="text-xs text-neutral-400">
                                Contrato sin aprobar
                              </span>
                            ) : approved ? null : pending ? (
                              userCanApprove && (
                                <FixationApprovalActions
                                  contractId={contract.id}
                                  fixationId={pending.id}
                                />
                              )
                            ) : (
                              <LotFixationForm contractId={contract.id} lotId={lot.id} />
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}

      {isDiferencial && !hasLots && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Fijaciones aprobadas</CardTitle>
            </CardHeader>
            <CardContent>
              {approvedFixations.length === 0 ? (
                <p className="text-sm text-neutral-400">Sin fijaciones aprobadas</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-neutral-500">
                    <tr>
                      <th className="pb-2 font-medium">Fecha</th>
                      <th className="pb-2 font-medium">Cantidad</th>
                      <th className="pb-2 font-medium">Precio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {approvedFixations.map((f) => (
                      <tr key={f.id} className="border-t border-neutral-100">
                        <td className="py-2 text-neutral-600">
                          {f.fixedDate.toISOString().slice(0, 10)}
                        </td>
                        <td className="py-2 text-neutral-900">{f.fixedQuantity} unidades</td>
                        <td className="py-2 text-neutral-600">{f.fixedPrice} usd cents/lb</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Registrar fijación</CardTitle>
            </CardHeader>
            <CardContent>
              {contract.approvalStatus !== "APROBADO" ? (
                <p className="text-sm text-neutral-400">
                  El contrato debe estar aprobado antes de registrar fijaciones.
                </p>
              ) : remaining <= 1e-6 ? (
                <p className="text-sm text-neutral-400">
                  El contrato ya está completamente fijado.
                </p>
              ) : (
                <NewFixationForm
                  contractId={contract.id}
                  remaining={remaining}
                  unit="unidades"
                />
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {isDiferencial && !hasLots && pendingFixations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Fijaciones pendientes / rechazadas</CardTitle>
          </CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead className="text-left text-neutral-500">
                <tr>
                  <th className="pb-2 font-medium">Fecha</th>
                  <th className="pb-2 font-medium">Cantidad</th>
                  <th className="pb-2 font-medium">Precio</th>
                  <th className="pb-2 font-medium">Estado</th>
                  {userCanApprove && <th className="pb-2 font-medium"></th>}
                </tr>
              </thead>
              <tbody>
                {pendingFixations.map((f) => (
                  <tr key={f.id} className="border-t border-neutral-100">
                    <td className="py-2 text-neutral-600">
                      {f.fixedDate.toISOString().slice(0, 10)}
                    </td>
                    <td className="py-2 text-neutral-900">{f.fixedQuantity} unidades</td>
                    <td className="py-2 text-neutral-600">{f.fixedPrice} usd cents/lb</td>
                    <td className="py-2">
                      <Badge variant={approvalVariant[f.approvalStatus]}>
                        {f.approvalStatus}
                      </Badge>
                    </td>
                    {userCanApprove && (
                      <td className="py-2">
                        {f.approvalStatus === "PENDIENTE" && (
                          <FixationApprovalActions
                            contractId={contract.id}
                            fixationId={f.id}
                          />
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
