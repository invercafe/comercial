"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { PdfClickToPlace } from "@/components/forms/pdf-click-to-place";

const POSITIONS = [
  { value: "bottom-right", label: "Abajo a la derecha" },
  { value: "bottom-center", label: "Abajo al centro" },
  { value: "bottom-left", label: "Abajo a la izquierda" },
  { value: "top-right", label: "Arriba a la derecha" },
];

type Mode = "auto" | "manual" | "preset";

export function SignDocumentPanel({
  contractId,
  documentId,
  documentFileUrl,
  signatureImageUrl,
}: {
  contractId: string;
  documentId: string;
  documentFileUrl: string;
  signatureImageUrl: string | null;
}) {
  const [signatureUrl, setSignatureUrl] = useState(signatureImageUrl);
  const [uploadingSignature, setUploadingSignature] = useState(false);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("auto");
  const [anchorText, setAnchorText] = useState("Firma de Invercafe Cerritos");
  const [position, setPosition] = useState("bottom-right");
  const [manualPoint, setManualPoint] = useState<{ pageNumber: number; x: number; y: number } | null>(
    null
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draftPoint, setDraftPoint] = useState<{ pageNumber: number; x: number; y: number } | null>(
    null
  );
  const [width, setWidth] = useState("160");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ documentId: string; anchorFound: boolean | null } | null>(
    null
  );

  async function handleSignatureFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSignature(true);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/usuarios/me/firma", { method: "POST", body: fd });
    setUploadingSignature(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo subir la firma");
      return;
    }
    const data = await res.json();
    setSignatureUrl(data.url);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "manual" && !manualPoint) {
      setError("Haz click en el documento para señalar dónde va la firma");
      return;
    }
    setLoading(true);
    setError("");

    const payload =
      mode === "auto"
        ? { mode, anchorText, position, width: width || undefined, notes: notes || undefined }
        : mode === "manual"
          ? {
              mode,
              pageNumber: manualPoint!.pageNumber,
              x: manualPoint!.x,
              y: manualPoint!.y,
              width: width || undefined,
              notes: notes || undefined,
            }
          : { mode, position, width: width || undefined, notes: notes || undefined };

    const res = await fetch(`/api/contratos/${contractId}/documentos/${documentId}/firmar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);
    setLoading(false);

    if (!res.ok) {
      setError(typeof data?.error === "string" ? data.error : "No se pudo firmar el documento");
      return;
    }

    setResult({ documentId: data.documentId, anchorFound: data.anchorFound });
    setOpen(false);
  }

  function reset() {
    setResult(null);
    setOpen(true);
    setManualPoint(null);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        {signatureUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- asset privado detrás de auth, next/image lo optimiza vía una ruta interna que no reenvía la cookie de sesión
          <img
            src={signatureUrl}
            alt="Tu firma"
            className="h-12 w-auto rounded border border-neutral-200 bg-white object-contain p-1"
          />
        ) : (
          <span className="text-xs text-neutral-400">Sin firma guardada</span>
        )}
        <label className="cursor-pointer text-xs text-blue-600 hover:underline">
          {uploadingSignature ? "Subiendo..." : signatureUrl ? "Cambiar firma" : "Subir mi firma"}
          <input
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={handleSignatureFile}
          />
        </label>
      </div>

      {!signatureUrl && (
        <p className="text-xs text-neutral-400">
          Sube una imagen de tu firma (PNG con fondo transparente recomendado) para poder
          contrafirmar documentos desde aquí.
        </p>
      )}

      {result && (
        <div className="flex flex-col gap-1.5 rounded-md border border-green-300 bg-green-50 p-3 text-xs text-green-800">
          <span>
            Firma agregada
            {result.anchorFound === true && " — se encontró el texto ancla y se ubicó junto a él."}
            {result.anchorFound === false &&
              " — no se encontró el texto ancla, se usó una posición por defecto. Revisa el resultado."}
          </span>
          <div className="flex gap-3">
            <Link
              href={`/contratos/documentos/${result.documentId}`}
              className="font-medium text-blue-700 hover:underline"
            >
              Ver documento firmado →
            </Link>
            <button type="button" className="text-neutral-600 hover:underline" onClick={reset}>
              Firmar de nuevo
            </button>
          </div>
        </div>
      )}

      {signatureUrl && !open && !result && (
        <Button type="button" size="sm" onClick={() => setOpen(true)}>
          Firmar este documento
        </Button>
      )}

      {signatureUrl && open && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 rounded-md border border-neutral-200 p-3">
          <div className="flex flex-col gap-1">
            <Label>¿Dónde va la firma?</Label>
            <div className="flex gap-3 text-xs">
              <label className="flex items-center gap-1">
                <input
                  type="radio"
                  checked={mode === "auto"}
                  onChange={() => setMode("auto")}
                />
                Automático (buscar texto)
              </label>
              <label className="flex items-center gap-1">
                <input
                  type="radio"
                  checked={mode === "manual"}
                  onChange={() => setMode("manual")}
                />
                Señalar en el documento
              </label>
              <label className="flex items-center gap-1">
                <input
                  type="radio"
                  checked={mode === "preset"}
                  onChange={() => setMode("preset")}
                />
                Posición fija
              </label>
            </div>
          </div>

          {mode === "auto" && (
            <>
              <div className="flex flex-col gap-1">
                <Label>Texto a buscar en el contrato</Label>
                <Input value={anchorText} onChange={(e) => setAnchorText(e.target.value)} required />
                <span className="text-[11px] text-neutral-400">
                  Se busca esa frase (ej. la línea de firma) y la firma se coloca justo encima. Ajusta
                  el texto si tu contrato usa otra palabra (ej. &quot;Seller&quot;, &quot;Vendedor&quot;).
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <Label>Si no se encuentra, usar</Label>
                <Select value={position} onChange={(e) => setPosition(e.target.value)}>
                  {POSITIONS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              </div>
            </>
          )}

          {mode === "manual" && (
            <div className="flex flex-col gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setDraftPoint(manualPoint);
                  setPickerOpen(true);
                }}
              >
                {manualPoint ? "Cambiar punto señalado" : "Abrir documento para señalar"}
              </Button>
              <span className="text-xs text-neutral-500">
                {manualPoint
                  ? `Punto seleccionado en la página ${manualPoint.pageNumber}.`
                  : "Todavía no has señalado dónde va la firma."}
              </span>
            </div>
          )}

          {mode === "preset" && (
            <div className="flex flex-col gap-1">
              <Label>Posición</Label>
              <Select value={position} onChange={(e) => setPosition(e.target.value)}>
                {POSITIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="flex flex-col gap-1">
            <Label>Ancho de la firma (pt)</Label>
            <Input type="number" min={60} max={320} value={width} onChange={(e) => setWidth(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label>Notas (opcional)</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <p className="text-xs text-neutral-400">
            Se creará una nueva versión &quot;Firmado final&quot; con tu firma superpuesta — el
            documento original queda intacto en el historial.
          </p>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={loading}>
              {loading ? "Firmando..." : "Firmar y guardar"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      )}

      {error && !open && !result && <p className="text-xs text-red-600">{error}</p>}

      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col gap-3 overflow-auto rounded-lg bg-white p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900">
                Señala dónde va tu firma
              </h3>
              <button
                type="button"
                className="text-neutral-400 hover:text-neutral-600"
                onClick={() => setPickerOpen(false)}
              >
                ✕
              </button>
            </div>
            <PdfClickToPlace
              pdfUrl={documentFileUrl}
              signatureUrl={signatureUrl}
              onPick={setDraftPoint}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setPickerOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!draftPoint}
                onClick={() => {
                  setManualPoint(draftPoint);
                  setPickerOpen(false);
                }}
              >
                Usar este punto
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
