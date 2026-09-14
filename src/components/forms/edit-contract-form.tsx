"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PriceInput } from "@/components/ui/price-input";
import { SignedNumberInput } from "@/components/ui/signed-number-input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { EditableSelect } from "@/components/forms/editable-select";
import {
  calculateContractTotals,
  calculateContainerCount,
  suggestLotUnidades,
} from "@/lib/contract-calculations";
import { getFuturePositions, suggestFuturePosition } from "@/lib/futures";
import { getShippingMonths } from "@/lib/shipping-months";

type ContractForEdit = {
  id: string;
  contractNumber: string;
  client: string;
  clientFinal: string;
  clientEmail: string;
  contractDate: string;
  buyerRef: string;
  broker: string;
  brokerRef: string;
  quantity: string;
  kgPerUnit: string;
  packingType: string;
  additionalPacking: string;
  quality: string;
  cert: string;
  certGroup: string;
  shippingMonth: string;
  shippingHalf: string;
  port: string;
  priceType: string;
  price: string;
  futurePosition: string;
  additionalLotsFx: string;
  unidadesPorContenedor: string;
  containerSize: string;
  pssRequired: boolean;
  pssGrams: string;
  pdfUrl: string;
  notes: string;
};

export function EditContractForm({
  contract,
  hasLots,
}: {
  contract: ContractForEdit;
  hasLots: boolean;
}) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [touchedUnidadesPorContenedor, setTouchedUnidadesPorContenedor] = useState(false);
  const [touchedFuturePosition, setTouchedFuturePosition] = useState(
    Boolean(contract.futurePosition)
  );
  const [form, setForm] = useState({
    contractNumber: contract.contractNumber,
    client: contract.client,
    clientFinal: contract.clientFinal,
    clientEmail: contract.clientEmail,
    contractDate: contract.contractDate,
    buyerRef: contract.buyerRef,
    broker: contract.broker,
    brokerRef: contract.brokerRef,
    quantity: contract.quantity,
    kgPerUnit: contract.kgPerUnit,
    packingType: contract.packingType,
    additionalPacking: contract.additionalPacking,
    quality: contract.quality,
    cert: contract.cert,
    certGroup: contract.certGroup,
    shippingMonth: contract.shippingMonth,
    shippingHalf: contract.shippingHalf,
    port: contract.port,
    priceType: contract.priceType,
    price:
      contract.priceType === "DIFERENCIAL" && !/^[+-]/.test(contract.price)
        ? `+${contract.price}`
        : contract.price,
    futurePosition: contract.futurePosition,
    additionalLotsFx: contract.additionalLotsFx,
    unidadesPorContenedor: contract.unidadesPorContenedor,
    containerSize: contract.containerSize,
    numeroLotesFisicos: "",
    pssRequired: contract.pssRequired,
    pssGrams: contract.pssGrams,
    notes: contract.notes,
  });

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleKgPerUnitChange(kgPerUnit: string) {
    setForm((f) => ({
      ...f,
      kgPerUnit,
      unidadesPorContenedor:
        !touchedUnidadesPorContenedor && Number(kgPerUnit) > 0
          ? String(Math.round(suggestLotUnidades(Number(kgPerUnit))))
          : f.unidadesPorContenedor,
    }));
  }

  function handleUnidadesPorContenedorChange(value: string) {
    setTouchedUnidadesPorContenedor(true);
    update("unidadesPorContenedor", value);
  }

  function handleShippingMonthChange(shippingMonth: string) {
    setForm((f) => ({
      ...f,
      shippingMonth,
      futurePosition: !touchedFuturePosition
        ? suggestFuturePosition(shippingMonth)
        : f.futurePosition,
    }));
  }

  function handleFuturePositionChange(value: string) {
    setTouchedFuturePosition(true);
    update("futurePosition", value);
  }

  function handlePriceTypeChange(priceType: string) {
    setForm((f) => ({
      ...f,
      priceType,
      price:
        priceType === "DIFERENCIAL"
          ? f.price === "" || f.price.startsWith("+") || f.price.startsWith("-")
            ? f.price
            : `+${f.price}`
          : f.price.replace(/^[+-]/, ""),
    }));
  }

  const totals = calculateContractTotals({
    quantity: Number(form.quantity) || 0,
    kgPerUnit: Number(form.kgPerUnit) || 0,
    additionalLotsFx: Number(form.additionalLotsFx) || 0,
  });

  const suggestedContainerCount = calculateContainerCount({
    quantity: Number(form.quantity) || 0,
    unidadesPorContenedor: Number(form.unidadesPorContenedor) || 0,
  });

  const futurePositions = getFuturePositions();
  // Si el contrato ya tenía una posición fuera de la ventana rodante actual
  // (por ejemplo, un contrato viejo), se conserva como opción para no dejar
  // el campo en blanco al editar.
  if (form.futurePosition && !futurePositions.some((p) => p.value === form.futurePosition)) {
    futurePositions.unshift({ value: form.futurePosition, label: form.futurePosition });
  }

  const shippingMonths = getShippingMonths();
  if (form.shippingMonth && !shippingMonths.some((m) => m.value === form.shippingMonth)) {
    shippingMonths.unshift({ value: form.shippingMonth, label: form.shippingMonth });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    let pdfUrl: string | undefined = contract.pdfUrl || undefined;
    if (file) {
      const fd = new FormData();
      fd.append("file", file);
      const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
      if (!uploadRes.ok) {
        setLoading(false);
        setError("No se pudo subir el PDF del contrato");
        return;
      }
      const uploadData = await uploadRes.json();
      pdfUrl = uploadData.url;
    }

    const payload = { ...form, pdfUrl };

    const res = await fetch(`/api/contratos/${contract.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(
        typeof data?.error === "string" ? data.error : "No se pudo guardar el contrato"
      );
      return;
    }

    router.push(`/contratos/${contract.id}`);
    router.refresh();
  }

  return (
    <Card className="max-w-3xl">
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-6 pt-2">
          <section className="flex flex-col gap-4">
            <h2 className="text-sm font-semibold text-neutral-900">Identificación</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Número de contrato (P.O.)</Label>
                <Input disabled value={form.contractNumber} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Fecha de contrato</Label>
                <Input
                  type="date"
                  required
                  value={form.contractDate}
                  onChange={(e) => update("contractDate", e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Cliente</Label>
              <EditableSelect
                category="CLIENTE"
                value={form.client}
                onChange={(v) => update("client", v)}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Cliente final (opcional)</Label>
              <EditableSelect
                category="CLIENTE_FINAL"
                value={form.clientFinal}
                onChange={(v) => update("clientFinal", v)}
                placeholder="Sin cliente final"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Correo del cliente (opcional)</Label>
              <Input
                type="email"
                value={form.clientEmail}
                onChange={(e) => update("clientEmail", e.target.value)}
                placeholder="para enviar documentos y contratos firmados"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Buyer ref</Label>
              <Input
                value={form.buyerRef}
                onChange={(e) => update("buyerRef", e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Broker</Label>
                <EditableSelect
                  category="BROKER"
                  value={form.broker}
                  onChange={(v) => update("broker", v)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Broker ref</Label>
                <Input
                  value={form.brokerRef}
                  onChange={(e) => update("brokerRef", e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
            <h2 className="text-sm font-semibold text-neutral-900">Cantidad y empaque</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Cantidad (unidades)</Label>
                <Input
                  type="number"
                  step="any"
                  required
                  value={form.quantity}
                  onChange={(e) => update("quantity", e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Kg por unidad</Label>
                <EditableSelect
                  category="KG_PER_UNIT"
                  value={form.kgPerUnit}
                  onChange={handleKgPerUnitChange}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Tipo de empaque</Label>
                <EditableSelect
                  category="PACKING_TYPE"
                  value={form.packingType}
                  onChange={(v) => update("packingType", v)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Empaque adicional</Label>
                <EditableSelect
                  category="ADDITIONAL_PACKING"
                  value={form.additionalPacking}
                  onChange={(v) => update("additionalPacking", v)}
                />
              </div>
            </div>

            {(Number(form.quantity) > 0 || Number(form.kgPerUnit) > 0) && (
              <div className="rounded-md bg-neutral-50 p-3 text-sm text-neutral-600">
                Total: {totals.totalKg.toLocaleString()} kg · equivalente a{" "}
                {totals.equiBags70kg.toFixed(1)} sacos de 70kg
              </div>
            )}

            <div className="rounded-md border border-neutral-200 p-3">
              <p className="mb-3 text-xs text-neutral-500">
                {hasLots
                  ? "Este valor afecta el peso por contenedor hacia adelante, pero no cambia el número de renglones ya creados."
                  : "Opcional: si este contrato se embarca en varios contenedores y quieres ver cada uno como su propio renglón (con su número ICO, y si es diferencial, su propia fijación), indica las unidades por contenedor."}
              </p>
              <div className="grid grid-cols-3 gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label>Unidades por contenedor</Label>
                  <Input
                    type="number"
                    step="any"
                    value={form.unidadesPorContenedor}
                    onChange={(e) => handleUnidadesPorContenedorChange(e.target.value)}
                  />
                </div>
                {!hasLots && (
                  <div className="flex flex-col gap-1.5">
                    <Label>Número de lotes físicos</Label>
                    <div className="flex gap-2">
                      <Input
                        type="number"
                        step="1"
                        value={form.numeroLotesFisicos}
                        onChange={(e) => update("numeroLotesFisicos", e.target.value)}
                      />
                      {suggestedContainerCount !== null && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            update(
                              "numeroLotesFisicos",
                              String(Math.round(suggestedContainerCount))
                            )
                          }
                        >
                          Usar {suggestedContainerCount.toFixed(1)}
                        </Button>
                      )}
                    </div>
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <Label>Número de contenedores</Label>
                  <Input
                    disabled
                    value={
                      suggestedContainerCount !== null
                        ? suggestedContainerCount.toFixed(2)
                        : ""
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 max-w-xs">
              <Label>Tamaño de contenedor</Label>
              <Select
                value={form.containerSize}
                onChange={(e) => update("containerSize", e.target.value)}
              >
                <option value="">Seleccionar...</option>
                <option value="20">20 pies</option>
                <option value="40">40 pies</option>
                <option value="OTRO">Otro</option>
              </Select>
            </div>
          </section>

          <section className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
            <h2 className="text-sm font-semibold text-neutral-900">Calidad y certificación</h2>
            <div className="grid grid-cols-3 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Calidad</Label>
                <EditableSelect
                  category="QUALITY"
                  value={form.quality}
                  onChange={(v) => update("quality", v)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Certificación</Label>
                <EditableSelect
                  category="CERT"
                  value={form.cert}
                  onChange={(v) => update("cert", v)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Grupo de certificación</Label>
                <EditableSelect
                  category="CERT_GROUP"
                  value={form.certGroup}
                  onChange={(v) => update("certGroup", v)}
                />
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
            <h2 className="text-sm font-semibold text-neutral-900">Logística</h2>
            <div className="grid grid-cols-3 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Mes de embarque</Label>
                <Select
                  value={form.shippingMonth}
                  onChange={(e) => handleShippingMonthChange(e.target.value)}
                >
                  <option value="">Seleccionar...</option>
                  {shippingMonths.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Quincena de embarque</Label>
                <EditableSelect
                  category="SHIPPING_HALF"
                  value={form.shippingHalf}
                  onChange={(v) => update("shippingHalf", v)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Puerto</Label>
                <EditableSelect
                  category="PORT"
                  value={form.port}
                  onChange={(v) => update("port", v)}
                />
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
            <h2 className="text-sm font-semibold text-neutral-900">Precio</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Tipo de precio</Label>
                <Select
                  value={form.priceType}
                  onChange={(e) => handlePriceTypeChange(e.target.value)}
                >
                  <option value="DIFERENCIAL">Diferencial (contra NY KC)</option>
                  <option value="FIJO">Fijo</option>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {form.priceType === "DIFERENCIAL"
                    ? "Diferencial (usd cts/lb)"
                    : "Precio (usd cents/lb)"}
                </Label>
                {form.priceType === "DIFERENCIAL" ? (
                  <SignedNumberInput
                    required
                    placeholder="+5 o -5"
                    value={form.price}
                    onChange={(v) => update("price", v)}
                  />
                ) : (
                  <PriceInput
                    required
                    value={form.price}
                    onChange={(v) => update("price", v)}
                  />
                )}
                {form.priceType === "DIFERENCIAL" && (
                  <p className="text-xs text-neutral-500">
                    Usa un número positivo si el diferencial es sobre NY, o negativo si es bajo NY.
                  </p>
                )}
              </div>
            </div>

            {form.priceType === "DIFERENCIAL" && (
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label>Posición de futuro (NY)</Label>
                  <Select
                    required
                    value={form.futurePosition}
                    onChange={(e) => handleFuturePositionChange(e.target.value)}
                  >
                    <option value="">Seleccionar...</option>
                    {futurePositions.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Lotes adicionales a fijar</Label>
                  <Input
                    type="number"
                    step="any"
                    value={form.additionalLotsFx}
                    onChange={(e) => update("additionalLotsFx", e.target.value)}
                  />
                </div>
              </div>
            )}

            {form.priceType === "DIFERENCIAL" && Number(form.quantity) > 0 && (
              <div className="rounded-md bg-neutral-50 p-3 text-sm text-neutral-600">
                Equivalente a {totals.equiLots275Bags.toFixed(2)} lotes (275 sacos) · total con
                lotes adicionales: {totals.total275BagsPfLots.toFixed(2)} lotes
              </div>
            )}
          </section>

          <section className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
            <h2 className="text-sm font-semibold text-neutral-900">PSS (muestra de preembarque)</h2>
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="radio"
                  name="pssRequired"
                  checked={form.pssRequired}
                  onChange={() => update("pssRequired", true)}
                />
                Requiere PSS
              </label>
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="radio"
                  name="pssRequired"
                  checked={!form.pssRequired}
                  onChange={() => update("pssRequired", false)}
                />
                No se requiere PSS
              </label>
            </div>
            {form.pssRequired && (
              <div className="flex flex-col gap-1.5 max-w-xs">
                <Label>Gramos de muestra</Label>
                <Input
                  type="number"
                  step="any"
                  required
                  value={form.pssGrams}
                  onChange={(e) => update("pssGrams", e.target.value)}
                />
              </div>
            )}
          </section>

          <section className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
            <div className="flex flex-col gap-1.5">
              <Label>Adjuntar PDF del contrato (opcional)</Label>
              {contract.pdfUrl && (
                <a
                  href={contract.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-600 hover:underline"
                >
                  Ver PDF actual
                </a>
              )}
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => document.getElementById("contract-pdf-input")?.click()}
                >
                  {file ? "Cambiar archivo" : "Subir nueva versión"}
                </Button>
                <span className="text-sm text-neutral-500">
                  {file ? file.name : "Ningún archivo seleccionado"}
                </span>
                <input
                  id="contract-pdf-input"
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </div>
              <p className="text-xs text-neutral-400">
                Para gestionar el estado de firma y enviar el documento al cliente, usa el{" "}
                <a href="/contratos/documentos" className="text-blue-600 hover:underline">
                  repositorio de documentos
                </a>
                .
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Notas</Label>
              <Input value={form.notes} onChange={(e) => update("notes", e.target.value)} />
            </div>
          </section>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push(`/contratos/${contract.id}`)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Guardando..." : "Guardar cambios"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
