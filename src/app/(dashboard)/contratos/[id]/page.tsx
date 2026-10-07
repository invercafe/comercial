import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  calculateContractTotals,
  activeForwards,
  displayContractStatus,
  displaySignatureStatus,
  formatDiferencial,
  summarizePssStatus,
} from "@/lib/contract-calculations";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NewFixationForm } from "@/components/forms/new-fixation-form";
import { EditFixationForm } from "@/components/forms/edit-fixation-form";
import { LotsTable } from "@/components/forms/lots-table";
import { VoidContractButton } from "@/components/forms/void-contract-button";

const pssVariant: Record<string, "gray" | "yellow" | "green" | "red"> = {
  neutral: "gray",
  amber: "yellow",
  green: "green",
  red: "red",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className="text-xs font-medium text-neutral-500">{label}</div>
      <div className="text-sm text-neutral-900">{children}</div>
    </div>
  );
}

export default async function ContratoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const contract = await prisma.contract.findUnique({
    where: { id },
    include: {
      fixations: { orderBy: { fixedDate: "asc" }, include: { forwards: true } },
      lots: {
        include: {
          fixations: true,
          pssShipments: { orderBy: { createdAt: "asc" } },
          forwards: true,
        },
        orderBy: { lotNumber: "asc" },
      },
      buyerRefHistory: { orderBy: { validFrom: "desc" }, include: { changedBy: true } },
    },
  });

  if (!contract) notFound();

  const isDiferencial = contract.priceType === "DIFERENCIAL";
  const hasLots = contract.lots.length > 0;
  const fixations = contract.fixations.filter((f) => f.approvalStatus !== "RECHAZADO");

  const lotFixations = contract.lots
    .flatMap((l) => l.fixations)
    .filter((f) => f.approvalStatus !== "RECHAZADO");
  const weightedAverage =
    lotFixations.length > 0
      ? lotFixations.reduce((sum, f) => sum + f.fixedPrice, 0) / lotFixations.length
      : null;
  const invoiceTotal = weightedAverage !== null ? weightedAverage + contract.price : null;

  const fixedQuantity = fixations.reduce((sum, f) => sum + f.fixedQuantity, 0);
  const remaining = contract.quantity - fixedQuantity;

  const totals = calculateContractTotals({
    quantity: contract.quantity,
    kgPerUnit: contract.kgPerUnit,
    additionalLotsFx: contract.additionalLotsFx,
  });

  const pssStatus = summarizePssStatus(contract.pssRequired, contract.lots);

  const approvedFixations = contract.fixations.filter((f) => f.approvalStatus === "APROBADO");
  const coveredFixations = approvedFixations.filter((f) => activeForwards(f.forwards).length > 0);

  const hasForwards = contract.lots.some((l) => l.forwards.length > 0);
  const hasFixations = contract.fixations.length > 0;
  const isVoided = contract.status === "CANCELADO";
  const canVoid = !isVoided && !hasFixations && !hasForwards;
  const voidBlockedReason = isVoided
    ? "Este contrato ya está anulado"
    : hasFixations
      ? "Ya tiene fijaciones registradas"
      : hasForwards
        ? "Ya tiene forwards registrados"
        : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">
            {contract.contractNumber}
          </h1>
          <p className="text-sm text-neutral-500">
            {contract.client}
            {contract.clientFinal && (
              <span className="text-neutral-400"> · cliente final: {contract.clientFinal}</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={displayContractStatus(contract.status).variant}>
            {displayContractStatus(contract.status).label}
          </Badge>
          {!isVoided && (
            <Link
              href={`/contratos/${contract.id}/editar`}
              className="text-sm text-blue-600 hover:underline"
            >
              Editar
            </Link>
          )}
          <VoidContractButton
            contractId={contract.id}
            canVoid={canVoid}
            blockedReason={voidBlockedReason}
          />
        </div>
      </div>

      <Card>
        <CardContent className="grid grid-cols-2 gap-x-6 gap-y-4 p-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          <Field label="Calidad">{contract.quality || "—"}</Field>
          <Field label="Cantidad">
            {contract.quantity} × {contract.kgPerUnit} kg = {totals.totalKg.toLocaleString()} kg
            <div className="text-xs text-neutral-500">
              {totals.equiBags70kg.toFixed(1)} sacos de 70kg
            </div>
          </Field>
          <Field label="Precio">
            {contract.priceType === "FIJO"
              ? `Fijo: ${contract.price.toFixed(2)} usd cents/lb`
              : `Dif: ${formatDiferencial(contract.price)} usd cents/lb`}
            {isDiferencial && contract.futurePosition && (
              <div className="text-xs text-neutral-500">vs. NY {contract.futurePosition}</div>
            )}
          </Field>
          <Field
            label={
              isDiferencial ? (hasLots ? "Lotes fijados / pendientes" : "Fijado / Pendiente") : "Empaque"
            }
          >
            {isDiferencial
              ? hasLots
                ? `${lotFixations.length} / ${contract.lots.length - lotFixations.length}`
                : `${fixedQuantity} / ${remaining} unidades`
              : contract.packingType || "—"}
          </Field>
          <Field label="Certificación">
            {contract.cert || "—"} {contract.certGroup ? `(${contract.certGroup})` : ""}
          </Field>
          <Field label="Puerto">{contract.port || "—"}</Field>
          <Field label="Mes embarque">
            {contract.shippingMonth
              ? `${contract.shippingMonth} (${
                  contract.shippingHalf === "1"
                    ? "1H"
                    : contract.shippingHalf === "2"
                      ? "2H"
                      : "Full"
                })`
              : "—"}
          </Field>
          <Field label="Broker">{contract.broker || "—"}</Field>
          {(contract.buyerRef || contract.buyerRefHistory.length > 0) && (
            <Field label="Buyer ref">
              {contract.buyerRef || "—"}
              {contract.buyerRefHistory.length > 1 && (
                <details className="text-xs text-neutral-500">
                  <summary className="cursor-pointer hover:underline">
                    ver historial ({contract.buyerRefHistory.length})
                  </summary>
                  <ul className="mt-1 flex flex-col gap-0.5">
                    {contract.buyerRefHistory.map((h) => (
                      <li key={h.id}>
                        {h.reference} — {h.changedBy.name}, {h.validFrom.toISOString().slice(0, 10)}
                        {h.validTo ? ` a ${h.validTo.toISOString().slice(0, 10)}` : " (vigente)"}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </Field>
          )}
          <Field label="PSS">
            <div className="flex flex-col gap-1">
              <Badge variant={pssVariant[pssStatus.tone]}>{pssStatus.label}</Badge>
              {contract.pssRequired && contract.pssGrams && (
                <span className="text-xs text-neutral-500">{contract.pssGrams} g</span>
              )}
              {isVoided ? (
                <span
                  className="cursor-not-allowed text-xs text-neutral-300"
                  title="Este contrato está anulado"
                >
                  Gestionar en PSS →
                </span>
              ) : (
                <Link href="/pss" className="text-xs text-blue-600 hover:underline">
                  Gestionar en PSS →
                </Link>
              )}
            </div>
          </Field>
          {isDiferencial && approvedFixations.length > 0 && (
            <Field label="Cobertura FX">
              <div className="flex flex-col gap-1">
                <Badge variant={coveredFixations.length >= approvedFixations.length ? "green" : "orange"}>
                  {coveredFixations.length} / {approvedFixations.length} cubiertos
                </Badge>
                <Link href="/treasury" className="text-xs text-blue-600 hover:underline">
                  Gestionar en Treasury →
                </Link>
              </div>
            </Field>
          )}
          <Field label="Documentos">
            <div className="flex flex-col gap-1">
              <Badge variant={displaySignatureStatus(contract.signatureStatus).variant}>
                {displaySignatureStatus(contract.signatureStatus).label}
              </Badge>
              <div className="flex gap-1.5 text-[11px] text-neutral-400">
                <span className={contract.sentToClientAt ? "text-green-700" : ""}>
                  {contract.sentToClientAt ? "✓" : "·"} Enviado
                </span>
                <span className={contract.clientSignedAt ? "text-green-700" : ""}>
                  {contract.clientSignedAt ? "✓" : "·"} Cliente
                </span>
                <span className={contract.ourSignedAt ? "text-green-700" : ""}>
                  {contract.ourSignedAt ? "✓" : "·"} Invercafe
                </span>
              </div>
              {contract.pdfUrl && (
                <a
                  href={contract.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-600 hover:underline"
                >
                  Ver último documento
                </a>
              )}
              {isVoided ? (
                <span
                  className="cursor-not-allowed text-xs text-neutral-300"
                  title="Este contrato está anulado"
                >
                  Gestionar en Documentos →
                </span>
              ) : (
                <Link
                  href={`/documentos?contract=${contract.id}`}
                  className="text-xs text-blue-600 hover:underline"
                >
                  Gestionar en Documentos →
                </Link>
              )}
            </div>
          </Field>
        </CardContent>
      </Card>

      {hasLots && (
        <>
          {isDiferencial && (
            <Card>
              <CardContent className="grid grid-cols-3 gap-x-6 gap-y-4 p-4">
                <Field label="Promedio ponderado">
                  {weightedAverage !== null ? `${weightedAverage.toFixed(2)} usd cents/lb` : "—"}
                </Field>
                <Field label="Diferencial">
                  {formatDiferencial(contract.price)} usd cents/lb
                </Field>
                <Field label="Total factura">
                  <span className="font-medium">
                    {invoiceTotal !== null ? `${invoiceTotal.toFixed(2)} usd cents/lb` : "—"}
                  </span>
                </Field>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Lotes</CardTitle>
            </CardHeader>
            <CardContent>
              <LotsTable
                contractId={contract.id}
                contractQuantity={contract.quantity}
                contractKgPerUnit={contract.kgPerUnit}
                contractPort={contract.port}
                isDiferencial={isDiferencial}
                readOnly={isVoided}
                lots={contract.lots.map((lot) => {
                  const fixation = lot.fixations.find((f) => f.approvalStatus !== "RECHAZADO");
                  const blockers: string[] = [];
                  if (lot.fixations.length > 0) blockers.push("fijación");
                  if (lot.icoLotNumber) blockers.push("número ICO");
                  if (lot.pssShipments.length > 0) blockers.push("historial de PSS");
                  return {
                    id: lot.id,
                    lotNumber: lot.lotNumber,
                    type: lot.type,
                    unidades: lot.unidades,
                    containerSize: lot.containerSize,
                    port: lot.port,
                    icoLotNumber: lot.icoLotNumber,
                    icoCoffeeYear: lot.icoCoffeeYear,
                    pssStatus: summarizePssStatus(contract.pssRequired, [lot]),
                    fixation: fixation
                      ? {
                          id: fixation.id,
                          fixedPrice: fixation.fixedPrice,
                          fixedDate: fixation.fixedDate.toISOString().slice(0, 10),
                        }
                      : null,
                    blockers,
                  };
                })}
              />
            </CardContent>
          </Card>
        </>
      )}

      {isDiferencial && !hasLots && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Fijaciones registradas</CardTitle>
            </CardHeader>
            <CardContent>
              {fixations.length === 0 ? (
                <p className="text-sm text-neutral-400">Sin fijaciones registradas</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-neutral-500">
                    <tr>
                      <th className="pb-2 font-medium">Fecha</th>
                      <th className="pb-2 font-medium">Cantidad</th>
                      <th className="pb-2 font-medium">Precio</th>
                      <th className="pb-2 font-medium"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {fixations.map((f) => (
                      <tr key={f.id} className="border-t border-neutral-100">
                        <td className="py-2 text-neutral-600">
                          {f.fixedDate.toISOString().slice(0, 10)}
                        </td>
                        <td className="py-2 text-neutral-900">{f.fixedQuantity} unidades</td>
                        <td className="py-2 text-neutral-600">{f.fixedPrice.toFixed(2)} usd cents/lb</td>
                        <td className="py-2">
                          <EditFixationForm
                            contractId={contract.id}
                            fixationId={f.id}
                            fixedPrice={f.fixedPrice}
                            fixedDate={f.fixedDate.toISOString().slice(0, 10)}
                          />
                        </td>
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
              {remaining <= 1e-6 ? (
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
    </div>
  );
}
