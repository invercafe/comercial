"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

export type PickedPoint = { pageNumber: number; x: number; y: number };
type MarkerPoint = PickedPoint & { xRatio: number; yRatio: number };

const MAX_POINTS = 2;

/**
 * Selector de hasta 2 puntos sobre el PDF renderizado — un documento a
 * veces necesita la firma en dos lugares (dos bloques de firma en el mismo
 * contrato). Cada click agrega un punto con su propia marca visual; click
 * sobre una marca ya puesta la quita, para poder corregir sin reiniciar
 * todo. `onChange` reporta siempre la lista completa vigente.
 */
export function PdfClickToPlace({
  pdfUrl,
  signatureUrl,
  initialPoints = [],
  onChange,
}: {
  pdfUrl: string;
  signatureUrl: string | null;
  initialPoints?: PickedPoint[];
  onChange: (points: PickedPoint[]) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const docRef = useRef<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(1);
  const [pagePointSize, setPagePointSize] = useState({ width: 0, height: 0 });
  const [points, setPoints] = useState<MarkerPoint[]>(
    initialPoints.map((p) => ({ ...p, xRatio: 0, yRatio: 0 }))
  );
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

      // Los puntos ya señalados en esta página se ubican de nuevo en la
      // pantalla (xRatio/yRatio) ahora que se conoce el tamaño real de la
      // página renderizada — necesario tanto al cambiar de página como al
      // recibir initialPoints de una sesión anterior.
      setPoints((prev) =>
        prev.map((p) =>
          p.pageNumber === pageNumber
            ? { ...p, xRatio: p.x / pointViewport.width, yRatio: 1 - p.y / pointViewport.height }
            : p
        )
      );
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageNumber, status]);

  function commit(next: MarkerPoint[]) {
    setPoints(next);
    onChange(next.map(({ xRatio, yRatio, ...p }) => p));
  }

  function handleClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (points.length >= MAX_POINTS) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / rect.width;
    const yRatio = (e.clientY - rect.top) / rect.height;
    const point: MarkerPoint = {
      pageNumber,
      x: xRatio * pagePointSize.width,
      y: (1 - yRatio) * pagePointSize.height,
      xRatio,
      yRatio,
    };
    commit([...points, point]);
  }

  function removePoint(index: number) {
    commit(points.filter((_, i) => i !== index));
  }

  if (status === "error") {
    return <p className="text-xs text-red-600">No se pudo cargar el visor: {error}</p>;
  }

  const pointsOnPage = points
    .map((p, i) => ({ ...p, index: i }))
    .filter((p) => p.pageNumber === pageNumber);

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-neutral-500">
        Haz click en cada punto donde debe ir la firma (hasta {MAX_POINTS} — click sobre una marca
        para quitarla). {points.length}/{MAX_POINTS} señalado{points.length === 1 ? "" : "s"}.
      </p>
      <div className="relative inline-block max-h-[65vh] overflow-auto rounded border border-neutral-300">
        <canvas
          ref={canvasRef}
          onClick={handleClick}
          className="block max-w-full cursor-crosshair"
        />
        {pointsOnPage.map((p) => (
          <button
            key={p.index}
            type="button"
            title="Quitar este punto"
            onClick={(e) => {
              e.stopPropagation();
              removePoint(p.index);
            }}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
            style={{ left: `${p.xRatio * 100}%`, top: `${p.yRatio * 100}%` }}
          >
            {signatureUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- asset privado detrás de auth
              <img src={signatureUrl} alt="" className="w-20 opacity-80" />
            ) : (
              <div className="h-6 w-20 border-2 border-dashed border-red-500" />
            )}
          </button>
        ))}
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
