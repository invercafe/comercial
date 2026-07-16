import { Fragment } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { calculateContractTotals, calculateFixationKg } from "@/lib/contract-calculations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { ExportCsvButton } from "@/components/forms/export-csv-button";
import { PssTracker } from "@/components/forms/pss-tracker";
import { cn } from "@/lib/utils";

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

export default async function ContratosPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const params = await searchParams;
  const clients = await prisma.client.findMany({ orderBy: { name: "asc" } });

  const contracts = await prisma.contract.findMany({
    where: {
      clientId: params.clientId || undefined,
      quality: params.quality ? { contains: params.quality } : undefined,
      status: (params.status as never) || undefined,
      contractDate: {
        gte: params.from ? new Date(params.from) : undefined,
        lte: params.to ? new Date(params.to) : undefined,
      },
    },
    include: {
      client: true,
      fixations: { include: { lot: true } },
      lots: { include: { fixations: true }, orderBy: { lotNumber: "asc" } },
    },
    orderBy: { contractDate: "desc" },
  });

  const rows = contracts.map((c) => {
    const fixedKg = c.fixations
      .filter((f) => f.approvalStatus === "APROBADO")
      .reduce((sum, f) => sum + calculateFixationKg(f, c), 0);
    const { equiBags70kg } = calculateContractTotals({
      quantity: c.quantity,
      kgPerUnit: c.kgPerUnit,
      additionalLotsFx: c.additionalLotsFx,
    });
    const lots = c.lots.map((lot) => ({
      id: lot.id,
      lotNumber: lot.lotNumber,
      type: lot.type,
      icoLotNumber: lot.icoLotNumber,
      approvedFixation: lot.fixations.find((f) => f.approvalStatus === "APROBADO") ?? null,
      pendingFixation: lot.fixations.find((f) => f.approvalStatus === "PENDIENTE") ?? null,
    }));
    return {
      id: c.id,
      contractDate: c.contractDate.toISOString().slice(0, 10),
      contractNumber: c.contractNumber,
      client: c.client.name,
      quality: c.quality ?? "",
      quantity: c.quantity,
      kgPerUnit: c.kgPerUnit,
      unidadesPorContenedor: c.unidadesPorContenedor,
      equiBags70kg,
      shippingMonth: c.shippingMonth ?? "",
      priceType: c.priceType,
      price: c.price,
      fixedKg,
      pss: c.pss,
      pssSentDate: c.pssSentDate ? c.pssSentDate.toISOString().slice(0, 10) : null,
      pssApprovalStatus: c.pssApprovalStatus,
      status: c.status,
      approvalStatus: c.approvalStatus,
      lots,
    };
  });

  const csvRows = rows.map(({ lots, ...r }) => ({
    ...r,
    equiBags70kg: r.equiBags70kg.toFixed(1),
    fixedKg: r.priceType === "DIFERENCIAL" ? r.fixedKg : "",
  }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-neutral-900">Contratos</h1>
        <div className="flex gap-2">
          <ExportCsvButton rows={csvRows} />
          <Link href="/contratos/nuevo">
            <Button>Nuevo contrato</Button>
          </Link>
        </div>
      </div>

      <form className="flex flex-wrap items-end gap-3 rounded-lg border border-neutral-200 bg-white p-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Cliente</label>
          <Select name="clientId" defaultValue={params.clientId ?? ""} className="w-48">
            <option value="">Todos</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Calidad</label>
          <Input name="quality" defaultValue={params.quality ?? ""} className="w-40" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Estado</label>
          <Select name="status" defaultValue={params.status ?? ""} className="w-44">
            <option value="">Todos</option>
            <option value="REGISTRADO">Registrado</option>
            <option value="PENDIENTE_FIJACION">Pendiente fijación</option>
            <option value="FIJADO_PARCIAL">Fijado parcial</option>
            <option value="FIJADO">Fijado</option>
            <option value="CANCELADO">Cancelado</option>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Desde</label>
          <Input type="date" name="from" defaultValue={params.from ?? ""} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-neutral-500">Hasta</label>
          <Input type="date" name="to" defaultValue={params.to ?? ""} />
        </div>
        <Button type="submit" variant="outline">
          Filtrar
        </Button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-neutral-500">
            <tr>
              <th className="px-4 py-2 font-medium">Fecha</th>
              <th className="px-4 py-2 font-medium">Contrato</th>
              <th className="px-4 py-2 font-medium">Cliente</th>
              <th className="px-4 py-2 font-medium">Calidad</th>
              <th className="px-4 py-2 font-medium">Unidades × kg/u</th>
              <th className="px-4 py-2 font-medium">Total sacos 70kg</th>
              <th className="px-4 py-2 font-medium">Mes embarque</th>
              <th className="px-4 py-2 font-medium">Nº ICO</th>
              <th className="px-4 py-2 font-medium">PSS</th>
              <th className="px-4 py-2 font-medium">Precio</th>
              <th className="px-4 py-2 font-medium">Estado</th>
              <th className="px-4 py-2 font-medium">Aprobación</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Fragment key={r.id}>
                <tr className="border-t border-neutral-100 hover:bg-neutral-50">
                  <td className="px-4 py-2 text-neutral-600">{r.contractDate}</td>
                  <td className="px-4 py-2">
                    <Link
                      href={`/contratos/${r.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {r.contractNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-2 text-neutral-900">{r.client}</td>
                  <td className="px-4 py-2 text-neutral-600">{r.quality || "—"}</td>
                  <td className="px-4 py-2 text-neutral-600">
                    {r.quantity} × {r.kgPerUnit} kg
                  </td>
                  <td className="px-4 py-2 text-neutral-600">{r.equiBags70kg.toFixed(1)}</td>
                  <td className="px-4 py-2 text-neutral-600">{r.shippingMonth || "—"}</td>
                  <td className="px-4 py-2 text-neutral-600">—</td>
                  <td className="px-4 py-2 text-neutral-600">
                    {r.pss ? (
                      <PssTracker
                        contractId={r.id}
                        pssSentDate={r.pssSentDate}
                        pssApprovalStatus={r.pssApprovalStatus}
                      />
                    ) : (
                      "No aplica"
                    )}
                  </td>
                  <td className="px-4 py-2 text-neutral-600">
                    {r.price} cents/lb ({r.priceType === "FIJO" ? "fijo" : "dif."})
                  </td>
                  <td className="px-4 py-2">
                    <Badge variant={statusVariant[r.status]}>{r.status}</Badge>
                  </td>
                  <td className="px-4 py-2">
                    <Badge variant={approvalVariant[r.approvalStatus]}>
                      {r.approvalStatus}
                    </Badge>
                  </td>
                </tr>
                {r.lots.map((lot) => {
                  const isAdicional = lot.type === "ADICIONAL";
                  const isDiferencial = r.priceType === "DIFERENCIAL";
                  const estadoLabel = !isDiferencial
                    ? "precio fijo"
                    : lot.approvedFixation
                      ? `fijado a ${lot.approvedFixation.fixedPrice}`
                      : lot.pendingFixation
                        ? "pendiente de aprobación"
                        : "por fijar";

                  const rowTone = !isDiferencial
                    ? "green"
                    : lot.approvedFixation
                      ? "green"
                      : lot.pendingFixation
                        ? "amber"
                        : isAdicional
                          ? "purple"
                          : "red";
                  const rowToneClass = {
                    green: "bg-green-50/60",
                    red: "bg-red-50/60",
                    amber: "bg-amber-50/60",
                    purple: "bg-purple-50/60",
                    neutral: "bg-neutral-50/50",
                  }[rowTone];
                  const labelToneClass = {
                    green: "text-green-700",
                    red: "text-red-700",
                    amber: "text-amber-700",
                    purple: "text-purple-700",
                    neutral: "text-neutral-500",
                  }[rowTone];

                  return (
                    <tr key={lot.id} className={cn("border-t border-neutral-50", rowToneClass)}>
                      <td className="px-4 py-1.5"></td>
                      <td
                        className={cn(
                          "px-4 py-1.5 pl-8 text-xs",
                          labelToneClass,
                          isAdicional && "italic"
                        )}
                        colSpan={3}
                      >
                        ↳ Lote #{lot.lotNumber} ({isAdicional ? "Adicional" : "Físico"}) —{" "}
                        {estadoLabel}
                      </td>
                      <td className="px-4 py-1.5 text-xs text-neutral-500">
                        {isAdicional
                          ? "—"
                          : r.unidadesPorContenedor
                            ? `${r.unidadesPorContenedor} × ${r.kgPerUnit} kg`
                            : "—"}
                      </td>
                      <td className="px-4 py-1.5"></td>
                      <td className="px-4 py-1.5"></td>
                      <td className="px-4 py-1.5 font-mono text-xs text-neutral-500">
                        {isAdicional ? "No aplica" : lot.icoLotNumber || "—"}
                      </td>
                      <td className="px-4 py-1.5"></td>
                      <td className="px-4 py-1.5" colSpan={3}>
                        <Link
                          href={`/contratos/${r.id}`}
                          className={cn(
                            "text-xs hover:underline",
                            rowTone === "red"
                              ? "text-red-600"
                              : rowTone === "purple"
                                ? "text-purple-600"
                                : "text-blue-600"
                          )}
                        >
                          {!isDiferencial || lot.approvedFixation ? "Ver →" : "Fijar →"}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={12} className="px-4 py-6 text-center text-neutral-400">
                  No hay contratos que coincidan con los filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
