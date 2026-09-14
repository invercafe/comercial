import { readFile } from "fs/promises";
import path from "path";
import { pathToFileURL } from "url";
import type { TextItem } from "pdfjs-dist/types/src/display/api";

export type AnchorMatch = {
  found: true;
  pageIndex: number;
  pageWidth: number;
  pageHeight: number;
  x: number;
  y: number;
};

export type AnchorMiss = { found: false };

/**
 * Busca una frase (ej. "Firma de Invercafe Cerritos") dentro del texto del
 * PDF y devuelve la posición (en puntos PDF, origen abajo-izquierda) donde
 * empieza esa frase — el mismo patrón de "anchor tagging" que usa DocuSign
 * para ubicar campos en documentos sin formato fijo. Los textos de un PDF
 * llegan como fragmentos (no una línea completa por fragmento), así que se
 * agrupan por línea (misma coordenada Y aproximada) antes de buscar.
 */
export async function findAnchorText(
  pdfAbsPath: string,
  anchorText: string,
  { pageIndex, searchFromLastPage = true }: { pageIndex?: number; searchFromLastPage?: boolean } = {}
): Promise<AnchorMatch | AnchorMiss> {
  const needle = anchorText.trim().toLowerCase();
  if (!needle) return { found: false };

  const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // Bajo Turbopack, la resolución automática del "fake worker" de pdfjs (su
  // modo de correr sin un Worker real de Node) no encuentra el chunk
  // correcto — se le da la ruta absoluta real en node_modules para que no
  // tenga que adivinarla.
  pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(
    path.join(process.cwd(), "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs")
  ).toString();
  const buffer = await readFile(pdfAbsPath);
  // pdfjs exige un Uint8Array "puro" — un Buffer de Node (subclase) lo
  // rechaza en tiempo de ejecución con un error críptico.
  const bytes = new Uint8Array(buffer);
  const doc = await pdfjsLib.getDocument({ data: bytes }).promise;

  const pageIndexesToTry =
    pageIndex !== undefined
      ? [pageIndex]
      : searchFromLastPage
        ? Array.from({ length: doc.numPages }, (_, i) => doc.numPages - 1 - i)
        : Array.from({ length: doc.numPages }, (_, i) => i);

  for (const idx of pageIndexesToTry) {
    const page = await doc.getPage(idx + 1);
    const viewport = page.getViewport({ scale: 1 });
    const textContent = await page.getTextContent();
    const items = textContent.items.filter(
      (i): i is TextItem => "transform" in i && i.str.trim() !== ""
    );

    // Agrupa fragmentos en líneas por coordenada Y (redondeada), ordenados
    // de izquierda a derecha, para poder buscar frases que el PDF partió
    // en varios fragmentos de texto.
    const lines = new Map<number, TextItem[]>();
    for (const item of items) {
      const y = Math.round(item.transform[5]);
      const bucket = lines.get(y) ?? [];
      bucket.push(item);
      lines.set(y, bucket);
    }

    for (const [, lineItems] of lines) {
      lineItems.sort((a, b) => a.transform[4] - b.transform[4]);
      const lineText = lineItems.map((i) => i.str).join("");
      const matchIndex = lineText.toLowerCase().indexOf(needle);
      if (matchIndex === -1) continue;

      // Encuentra el fragmento donde empieza la coincidencia para usar su
      // X real (más preciso que asumir un ancho de caracter uniforme).
      let consumed = 0;
      let matchX = lineItems[0].transform[4];
      for (const item of lineItems) {
        if (consumed + item.str.length > matchIndex) {
          matchX = item.transform[4];
          break;
        }
        consumed += item.str.length;
      }

      return {
        found: true,
        pageIndex: idx,
        pageWidth: viewport.width,
        pageHeight: viewport.height,
        x: matchX,
        y: lineItems[0].transform[5],
      };
    }
  }

  return { found: false };
}
