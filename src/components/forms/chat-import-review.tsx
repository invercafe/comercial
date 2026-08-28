"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PriceInput } from "@/components/ui/price-input";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { NewContractForm } from "@/components/forms/new-contract-form";

type Candidate = {
  contractId: string;
  contractNumber: string;
  client: string;
  unfixedLots: { id: string; lotNumber: number; icoLotNumber: string | null }[];
};

type NuevaVentaData = {
  client?: string;
  buyerRef?: string;
  broker?: string;
  brokerRef?: string;
  quantity?: string;
  kgPerUnit?: string;
  packingType?: string;
  additionalPacking?: string;
  quality?: string;
  cert?: string;
  certGroup?: string;
  shippingMonth?: string;
  shippingHalf?: string;
  port?: string;
  priceType?: string;
  price?: string;
  futurePosition?: string;
  notes?: string;
};

type FijacionData = {
  buyerGuess?: string;
  priceGuess?: number;
  lotCountGuess?: number;
  dateGuess?: string;
  icoLotNumbersGuess?: string[];
  suggestedContractNumber?: string;
  candidates?: Candidate[];
};

type Item = {
  type: "NUEVA_VENTA" | "FIJACION" | "NO_INTERPRETABLE";
  sourceText: string;
  confidence: "alta" | "media" | "baja";
  nuevaVenta?: NuevaVentaData;
  fijacion?: FijacionData;
  note?: string;
};

const confidenceVariant = { alta: "green", media: "yellow", baja: "red" } as const;
const typeLabel = {
  NUEVA_VENTA: "Nueva venta",
  FIJACION: "Fijación",
  NO_INTERPRETABLE: "No interpretable",
} as const;
const typeVariant = { NUEVA_VENTA: "blue", FIJACION: "blue", NO_INTERPRETABLE: "gray" } as const;

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function FijacionCard({ item }: { item: Item }) {
  const router = useRouter();
  const fijacion = item.fijacion!;
  const candidates = fijacion.candidates ?? [];

  const [contractId, setContractId] = useState(candidates[0]?.contractId ?? "");
  const candidate = candidates.find((c) => c.contractId === contractId) ?? null;

  const defaultLotIds = (() => {
    if (!candidate) return new Set<string>();
    if (fijacion.icoLotNumbersGuess && fijacion.icoLotNumbersGuess.length > 0) {
      const matched = candidate.unfixedLots.filter(
        (l) => l.icoLotNumber && fijacion.icoLotNumbersGuess!.includes(l.icoLotNumber)
      );
      if (matched.length > 0) return new Set(matched.map((l) => l.id));
    }
    const n = fijacion.lotCountGuess && fijacion.lotCountGuess > 0 ? fijacion.lotCountGuess : 1;
    return new Set(candidate.unfixedLots.slice(0, n).map((l) => l.id));
  })();

  const [selectedLotIds, setSelectedLotIds] = useState<Set<string>>(defaultLotIds);
  const [price, setPrice] = useState(fijacion.priceGuess != null ? String(fijacion.priceGuess) : "");
  const [date, setDate] = useState(fijacion.dateGuess ?? todayIso());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  function handleContractChange(id: string) {
    setContractId(id);
    const c = candidates.find((cand) => cand.contractId === id);
    const n = fijacion.lotCountGuess && fijacion.lotCountGuess > 0 ? fijacion.lotCountGuess : 1;
    setSelectedLotIds(new Set((c?.unfixedLots ?? []).slice(0, n).map((l) => l.id)));
  }

  function toggleLot(lotId: string) {
    setSelectedLotIds((prev) => {
      const next = new Set(prev);
      if (next.has(lotId)) next.delete(lotId);
      else next.add(lotId);
      return next;
    });
  }

  async function handleConfirm() {
    if (!candidate || selectedLotIds.size === 0 || !price) return;
    setLoading(true);
    setError("");
    const res = await fetch(`/api/contratos/${candidate.contractId}/lotes/fijaciones/bulk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lotIds: Array.from(selectedLotIds),
        fixedPrice: price,
        fixedDate: date,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo aplicar la fijación");
      return;
    }
    setConfirmed(true);
    router.refresh();
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-2 pt-4">
        <div className="flex items-center gap-2">
          <Badge variant={typeVariant[item.type]}>{typeLabel[item.type]}</Badge>
          <Badge variant={confidenceVariant[item.confidence]}>confianza {item.confidence}</Badge>
        </div>
        <p className="whitespace-pre-line text-xs text-neutral-400">{item.sourceText}</p>

        {confirmed ? (
          <p className="text-sm font-medium text-green-700">✓ Fijación confirmada</p>
        ) : candidates.length === 0 ? (
          <p className="text-sm text-neutral-500">
            No se encontró un contrato con lotes sin fijar que coincida. Regístrala a mano.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-neutral-500">Contrato</label>
                <Select
                  className="w-56"
                  value={contractId}
                  onChange={(e) => handleContractChange(e.target.value)}
                >
                  {candidates.map((c) => (
                    <option key={c.contractId} value={c.contractId}>
                      {c.contractNumber} — {c.client}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-neutral-500">Precio</label>
                <PriceInput value={price} onChange={setPrice} className="w-28" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-neutral-500">Fecha de fijación</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-40" />
              </div>
              <Button
                type="button"
                size="sm"
                disabled={loading || selectedLotIds.size === 0 || !price}
                onClick={handleConfirm}
              >
                {loading ? "Aplicando..." : `Confirmar fijación (${selectedLotIds.size})`}
              </Button>
            </div>
            {candidate && (
              <div className="flex flex-wrap gap-3">
                {candidate.unfixedLots.map((lot) => (
                  <label key={lot.id} className="flex items-center gap-1 text-xs text-neutral-600">
                    <input
                      type="checkbox"
                      checked={selectedLotIds.has(lot.id)}
                      onChange={() => toggleLot(lot.id)}
                    />
                    Lote #{lot.lotNumber}
                    {lot.icoLotNumber ? ` (ICO ${lot.icoLotNumber})` : ""}
                  </label>
                ))}
              </div>
            )}
            {error && <p className="text-xs text-red-600">{error}</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function NuevaVentaCard({ item }: { item: Item }) {
  const [reviewing, setReviewing] = useState(false);
  const nuevaVenta = item.nuevaVenta ?? {};

  return (
    <Card>
      <CardContent className="flex flex-col gap-2 pt-4">
        <div className="flex items-center gap-2">
          <Badge variant={typeVariant[item.type]}>{typeLabel[item.type]}</Badge>
          <Badge variant={confidenceVariant[item.confidence]}>confianza {item.confidence}</Badge>
        </div>
        <p className="whitespace-pre-line text-xs text-neutral-400">{item.sourceText}</p>
        <p className="text-sm text-neutral-700">
          {nuevaVenta.client || "(cliente sin identificar)"}
          {nuevaVenta.quantity ? ` · ${nuevaVenta.quantity} unidades` : ""}
          {nuevaVenta.kgPerUnit ? ` × ${nuevaVenta.kgPerUnit} kg` : ""}
          {nuevaVenta.price ? ` · ${nuevaVenta.price}` : ""}
          {nuevaVenta.shippingMonth ? ` · ${nuevaVenta.shippingMonth}` : ""}
        </p>
        {!reviewing && (
          <Button type="button" size="sm" onClick={() => setReviewing(true)}>
            Revisar y crear
          </Button>
        )}
        {reviewing && (
          <NewContractForm
            initialValues={{
              client: nuevaVenta.client ?? "",
              buyerRef: nuevaVenta.buyerRef ?? "",
              broker: nuevaVenta.broker ?? "",
              brokerRef: nuevaVenta.brokerRef ?? "",
              quantity: nuevaVenta.quantity ?? "",
              kgPerUnit: nuevaVenta.kgPerUnit ?? "",
              packingType: nuevaVenta.packingType ?? "",
              additionalPacking: nuevaVenta.additionalPacking ?? "",
              quality: nuevaVenta.quality ?? "",
              cert: nuevaVenta.cert ?? "",
              certGroup: nuevaVenta.certGroup ?? "",
              shippingMonth: nuevaVenta.shippingMonth ?? "",
              shippingHalf: nuevaVenta.shippingHalf ?? "",
              port: nuevaVenta.port ?? "",
              priceType: nuevaVenta.priceType ?? "DIFERENCIAL",
              price: nuevaVenta.price ?? "",
              futurePosition: nuevaVenta.futurePosition ?? "",
              notes: nuevaVenta.notes ?? "",
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}

function NoInterpretableCard({ item }: { item: Item }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-2 pt-4">
        <div className="flex items-center gap-2">
          <Badge variant={typeVariant[item.type]}>{typeLabel[item.type]}</Badge>
        </div>
        <p className="whitespace-pre-line text-xs text-neutral-400">{item.sourceText}</p>
        {item.note && <p className="text-sm text-neutral-500">{item.note}</p>}
      </CardContent>
    </Card>
  );
}

export function ChatImportReview() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState<Item[] | null>(null);
  const [demo, setDemo] = useState(false);

  async function handleInterpret() {
    setLoading(true);
    setError("");
    setItems(null);
    const res = await fetch("/api/chat-import/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo interpretar el chat");
      return;
    }
    const data = await res.json();
    setDemo(!!data.demo);
    setItems(data.items ?? []);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label className="text-sm text-neutral-600">Pega aquí el texto del chat</label>
        <textarea
          className="min-h-48 rounded-md border border-neutral-300 p-3 text-sm"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Pega el chat de WhatsApp aquí..."
        />
        <div>
          <Button type="button" disabled={loading || !text.trim()} onClick={handleInterpret}>
            {loading ? "Interpretando..." : "Interpretar"}
          </Button>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      {items && (
        <div className="flex flex-col gap-3">
          {demo && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
              Modo de ejemplo: todavía no hay <code>ANTHROPIC_API_KEY</code> configurada, así que
              esto no es la interpretación de tu texto — son eventos de muestra fijos, para poder
              probar el resto de la pantalla mientras se configura la key. Los contratos/lotes que
              se sugieren abajo sí son reales.
            </div>
          )}
          <p className="text-sm text-neutral-500">{items.length} evento(s) identificado(s).</p>
          {items.map((item, i) =>
            item.type === "NUEVA_VENTA" ? (
              <NuevaVentaCard key={i} item={item} />
            ) : item.type === "FIJACION" ? (
              <FijacionCard key={i} item={item} />
            ) : (
              <NoInterpretableCard key={i} item={item} />
            )
          )}
        </div>
      )}
    </div>
  );
}
