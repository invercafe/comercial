"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export function DocumentUploadForm({ contractId }: { contractId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState("BORRADOR");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Selecciona un archivo PDF");
      return;
    }
    setLoading(true);
    setError("");

    const fd = new FormData();
    fd.append("file", file);
    const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
    if (!uploadRes.ok) {
      setLoading(false);
      setError("No se pudo subir el archivo");
      return;
    }
    const { url } = await uploadRes.json();

    const res = await fetch(`/api/contratos/${contractId}/documentos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileUrl: url, kind, notes: notes || undefined }),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "No se pudo registrar el documento");
      return;
    }

    setOpen(false);
    setFile(null);
    setKind("BORRADOR");
    setNotes("");
    router.refresh();
  }

  if (!open) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        Subir documento
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-80 flex-col gap-2 rounded-md border border-neutral-200 bg-white p-3"
    >
      <div className="flex flex-col gap-1">
        <Label>Tipo de documento</Label>
        <Select value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="BORRADOR">Borrador</option>
          <option value="FIRMADO_CLIENTE">Firmado por cliente</option>
          <option value="FIRMADO_FINAL">Firmado final (ambas partes)</option>
          <option value="OTRO">Otro</option>
        </Select>
      </div>
      <div className="flex flex-col gap-1">
        <Label>Archivo (PDF)</Label>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => document.getElementById(`doc-upload-input-${contractId}`)?.click()}
          >
            {file ? "Cambiar archivo" : "Seleccionar archivo"}
          </Button>
          <span className="truncate text-xs text-neutral-500">
            {file ? file.name : "Ningún archivo seleccionado"}
          </span>
          <input
            id={`doc-upload-input-${contractId}`}
            type="file"
            accept="application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="hidden"
          />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <Label>Notas (opcional)</Label>
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={loading}>
          {loading ? "Subiendo..." : "Guardar"}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
