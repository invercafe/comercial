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
  | { type: "manual"; x: number; y: number; pageNumber: number };

export type StampResult = {
  bytes: Uint8Array;
  pageIndex: number;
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

  let pageIndex: number;
  let x: number;
  let y: number;
  let placementUsed: StampResult["placementUsed"];
  let anchorFound: boolean | undefined;

  if (placement.type === "manual") {
    pageIndex = Math.min(Math.max(placement.pageNumber - 1, 0), pages.length - 1);
    // El click marca el centro deseado de la firma.
    x = placement.x - clampedWidth / 2;
    y = placement.y - sigHeight / 2;
    placementUsed = "manual";
  } else if (placement.type === "anchor") {
    const match = await findAnchorText(sourcePdfAbsPath, placement.anchorText, {
      pageIndex: placement.pageNumber ? placement.pageNumber - 1 : undefined,
    });
    anchorFound = match.found;
    if (match.found) {
      pageIndex = match.pageIndex;
      x = match.x;
      y = match.y + ANCHOR_GAP;
      placementUsed = "anchor";
    } else {
      pageIndex = placement.pageNumber ? placement.pageNumber - 1 : pages.length - 1;
      ({ x, y } = presetPosition(pages[pageIndex], placement.fallback, clampedWidth, sigHeight));
      placementUsed = "preset";
    }
  } else {
    pageIndex = placement.pageNumber ? placement.pageNumber - 1 : pages.length - 1;
    ({ x, y } = presetPosition(pages[pageIndex], placement.position, clampedWidth, sigHeight));
    placementUsed = "preset";
  }

  pageIndex = Math.min(Math.max(pageIndex, 0), pages.length - 1);
  const page = pages[pageIndex];
  const { width: pageWidth, height: pageHeight } = page.getSize();
  // Nunca dejar que la firma quede fuera de la hoja, sin importar de dónde
  // vino la posición (ancla, click manual o preset).
  x = Math.min(Math.max(x, 0), Math.max(pageWidth - clampedWidth, 0));
  y = Math.min(Math.max(y, 0), Math.max(pageHeight - sigHeight, 0));

  page.drawImage(sigImage, { x, y, width: clampedWidth, height: sigHeight });

  return { bytes: await pdfDoc.save(), pageIndex, placementUsed, anchorFound };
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
