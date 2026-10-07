import { PDFDocument } from "pdf-lib";
import { readFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { findAnchorText } from "@/lib/pdf-text-search";

const MARGIN = 36; // 0.5 pulgada en puntos PDF
const ANCHOR_GAP = 4; // separación entre la firma y el texto ancla, en puntos

export type SignaturePosition = "bottom-right" | "bottom-left" | "bottom-center" | "top-right";

export type SignaturePlacement =
  | { type: "preset"; position: SignaturePosition; pageNumber?: number }
  | { type: "anchor"; anchorText: string; pageNumber?: number; fallback: SignaturePosition }
  // Uno o dos puntos señalados a mano — un documento a veces necesita la
  // firma en dos lugares (ej. dos bloques de firma en el mismo contrato), y
  // ambos se estampan en una sola pasada sobre el mismo PDF.
  | { type: "manual"; points: { x: number; y: number; pageNumber: number }[] };

export type StampResult = {
  bytes: Uint8Array;
  pageIndexes: number[];
  placementUsed: "anchor" | "manual" | "preset";
  anchorFound?: boolean;
};

/**
 * Estampa una imagen de firma sobre una página del PDF y devuelve los
 * bytes del PDF resultante. No modifica el archivo original en disco —
 * quien llama decide dónde guardar el resultado, para que cada firma
 * quede como una versión nueva en el repositorio.
 */
export async function stampSignatureOnPdf({
  sourcePdfAbsPath,
  signatureImageAbsPath,
  placement,
  width = 160,
}: {
  sourcePdfAbsPath: string;
  signatureImageAbsPath: string;
  placement: SignaturePlacement;
  width?: number;
}): Promise<StampResult> {
  const pdfBytes = await readFile(sourcePdfAbsPath);
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const pages = pdfDoc.getPages();
  if (pages.length === 0) {
    throw new Error("El PDF no tiene páginas");
  }

  const rawSigBytes = await readFile(signatureImageAbsPath);
  // pdf-lib puede quedarse colgado (bloqueando todo el proceso de Node, no
  // solo esta request) si la imagen está dañada/truncada — se valida y
  // re-codifica con sharp primero, que sí falla rápido ante datos malas,
  // en vez de confiar ciegamente en el archivo tal como está en disco.
  let sigBytes: Buffer;
  try {
    sigBytes = await sharp(rawSigBytes).png().toBuffer();
  } catch {
    throw new Error("La imagen de la firma está dañada. Vuelve a subirla e intenta de nuevo.");
  }
  const sigImage = await pdfDoc.embedPng(sigBytes);

  const clampedWidth = Math.min(Math.max(width, 60), 320);
  const scale = clampedWidth / sigImage.width;
  const sigHeight = sigImage.height * scale;

  let placementUsed: StampResult["placementUsed"];
  let anchorFound: boolean | undefined;
  let stamps: { pageIndex: number; x: number; y: number }[];

  if (placement.type === "manual") {
    // El click marca el centro deseado de la firma en cada punto.
    stamps = placement.points.map((p) => ({
      pageIndex: Math.min(Math.max(p.pageNumber - 1, 0), pages.length - 1),
      x: p.x - clampedWidth / 2,
      y: p.y - sigHeight / 2,
    }));
    placementUsed = "manual";
  } else if (placement.type === "anchor") {
    const match = await findAnchorText(sourcePdfAbsPath, placement.anchorText, {
      pageIndex: placement.pageNumber ? placement.pageNumber - 1 : undefined,
    });
    anchorFound = match.found;
    if (match.found) {
      placementUsed = "anchor";
      stamps = [{ pageIndex: match.pageIndex, x: match.x, y: match.y + ANCHOR_GAP }];
    } else {
      const pageIndex = placement.pageNumber ? placement.pageNumber - 1 : pages.length - 1;
      const { x, y } = presetPosition(pages[pageIndex], placement.fallback, clampedWidth, sigHeight);
      placementUsed = "preset";
      stamps = [{ pageIndex, x, y }];
    }
  } else {
    const pageIndex = placement.pageNumber ? placement.pageNumber - 1 : pages.length - 1;
    const { x, y } = presetPosition(pages[pageIndex], placement.position, clampedWidth, sigHeight);
    placementUsed = "preset";
    stamps = [{ pageIndex, x, y }];
  }

  const pageIndexes: number[] = [];
  for (const stamp of stamps) {
    const pageIndex = Math.min(Math.max(stamp.pageIndex, 0), pages.length - 1);
    const page = pages[pageIndex];
    const { width: pageWidth, height: pageHeight } = page.getSize();
    // Nunca dejar que la firma quede fuera de la hoja, sin importar de dónde
    // vino la posición (ancla, click manual o preset).
    const x = Math.min(Math.max(stamp.x, 0), Math.max(pageWidth - clampedWidth, 0));
    const y = Math.min(Math.max(stamp.y, 0), Math.max(pageHeight - sigHeight, 0));
    page.drawImage(sigImage, { x, y, width: clampedWidth, height: sigHeight });
    pageIndexes.push(pageIndex);
  }

  return { bytes: await pdfDoc.save(), pageIndexes, placementUsed, anchorFound };
}

function presetPosition(
  page: { getSize(): { width: number; height: number } },
  position: SignaturePosition,
  width: number,
  height: number
) {
  const { width: pageWidth, height: pageHeight } = page.getSize();
  if (position === "bottom-right") return { x: pageWidth - MARGIN - width, y: MARGIN };
  if (position === "bottom-left") return { x: MARGIN, y: MARGIN };
  if (position === "bottom-center") return { x: (pageWidth - width) / 2, y: MARGIN };
  return { x: pageWidth - MARGIN - width, y: pageHeight - MARGIN - height }; // top-right
}

export function publicPathToAbs(publicPath: string) {
  return path.join(process.cwd(), "public", publicPath.replace(/^\//, ""));
}
