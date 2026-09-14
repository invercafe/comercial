"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

export function PdfClickToPlace({
  pdfUrl,
  signatureUrl,
  onPick,
}: {
  pdfUrl: string;
  signatureUrl: string | null;
  onPick: (point: { pageNumber: number; x: number; y: number } | null) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const docRef = useRef<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(1);
  const [pagePointSize, setPagePointSize] = useState({ width: 0, height: 0 });
  const [marker, setMarker] = useState<{ xRatio: number; yRatio: number } | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    (async () => {
      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url
        ).toString();
        const doc = await pdfjsLib.getDocument({ url: pdfUrl }).promise;
        if (cancelled) return;
        docRef.current = doc;
        setNumPages(doc.numPages);
        setPageNumber(doc.numPages);
        setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "No se pudo cargar el PDF");
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfUrl]);

  useEffect(() => {
    if (!docRef.current || status !== "ready") return;
    let cancelled = false;
    (async () => {
      const page = await docRef.current!.getPage(pageNumber);
      const pointViewport = page.getViewport({ scale: 1 });
      if (cancelled) return;
      setPagePointSize({ width: pointViewport.width, height: pointViewport.height });

      const canvas = canvasRef.current;
      if (!canvas) return;
      const renderViewport = page.getViewport({ scale: 1.4 });
      canvas.width = renderViewport.width;
      canvas.height = renderViewport.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      await page.render({ canvas, canvasContext: ctx, viewport: renderViewport }).promise;
      setMarker(null);
      onPick(null);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageNumber, status]);

  function handleClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / rect.width;
    const yRatio = (e.clientY - rect.top) / rect.height;
    setMarker({ xRatio, yRatio });
    onPick({
      pageNumber,
      x: xRatio * pagePointSize.width,
      y: (1 - yRatio) * pagePointSize.height,
    });
  }

  if (status === "error") {
    return <p className="text-xs text-red-600">No se pudo cargar el visor: {error}</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-neutral-500">
        Haz click en el punto exacto donde debe ir tu firma.
      </p>
      <div className="relative inline-block max-h-[65vh] overflow-auto rounded border border-neutral-300">
        <canvas
          ref={canvasRef}
          onClick={handleClick}
          className="block max-w-full cursor-crosshair"
        />
        {marker && (
          <div
            className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
            style={{ left: `${marker.xRatio * 100}%`, top: `${marker.yRatio * 100}%` }}
          >
            {signatureUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- asset privado detrás de auth
              <img src={signatureUrl} alt="" className="w-20 opacity-80" />
            ) : (
              <div className="h-6 w-20 border-2 border-dashed border-red-500" />
            )}
          </div>
        )}
      </div>
      {status === "loading" && <p className="text-xs text-neutral-400">Cargando página...</p>}
      {numPages > 1 && (
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            className="text-blue-600 hover:underline disabled:text-neutral-300"
            disabled={pageNumber <= 1}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
          >
            ← Anterior
          </button>
          <span>
            Página {pageNumber} / {numPages}
          </span>
          <button
            type="button"
            className="text-blue-600 hover:underline disabled:text-neutral-300"
            disabled={pageNumber >= numPages}
            onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
          >
            Siguiente →
          </button>
        </div>
      )}
    </div>
  );
}
