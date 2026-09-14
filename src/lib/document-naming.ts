const KIND_CODE: Record<string, string> = {
  BORRADOR: "borrador",
  FIRMADO_CLIENTE: "firmado-cliente",
  FIRMADO_FINAL: "firmado-final",
  OTRO: "otro",
};

const COMBINING_MARKS = /[̀-ͯ]/g;

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(COMBINING_MARKS, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function timestamp(date: Date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${yyyy}${mm}${dd}-${hh}${min}`;
}

/**
 * Nombre de archivo diseñado por nosotros (no el nombre original que suba
 * quien lo cargue): número de contrato + referencia del cliente (buyerRef)
 * para poder buscar/organizar por esa referencia, tipo de documento y
 * fecha/hora. La referencia del cliente va siempre, aunque esté vacía
 * ("sin-ref"), para que el patrón del nombre sea predecible.
 */
export function buildDocumentFileName({
  contractNumber,
  buyerRef,
  kind,
  date = new Date(),
}: {
  contractNumber: string;
  buyerRef?: string | null;
  kind: string;
  date?: Date;
}) {
  const refSlug = buyerRef && buyerRef.trim() ? slugify(buyerRef) : "sin-ref";
  const kindCode = KIND_CODE[kind] ?? "documento";
  return `${contractNumber}_${refSlug}_${kindCode}_${timestamp(date)}.pdf`;
}
