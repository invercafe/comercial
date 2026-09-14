export const SIGNATURE_STATUS_RANK = {
  PENDIENTE: 0,
  ENVIADO_CLIENTE: 1,
  FIRMADO_CLIENTE: 2,
  COMPLETADO: 3,
} as const;

export type SignatureStatus = keyof typeof SIGNATURE_STATUS_RANK;

export const STATUS_BY_DOCUMENT_KIND: Record<string, SignatureStatus> = {
  BORRADOR: "PENDIENTE",
  FIRMADO_CLIENTE: "FIRMADO_CLIENTE",
  FIRMADO_FINAL: "COMPLETADO",
  OTRO: "PENDIENTE",
};

/**
 * El estado de firma mostrado siempre se deriva de los tres hechos
 * explícitos del contrato (enviado / firmado por cliente / firmado por
 * nosotros) — nunca del último documento subido, que puede no reflejar el
 * orden real de los eventos (ej. alguien sube un "Borrador" nuevo después
 * de que el cliente ya firmó).
 */
export function deriveSignatureStatus(facts: {
  sentToClientAt: Date | null;
  clientSignedAt: Date | null;
  ourSignedAt: Date | null;
}): SignatureStatus {
  if (facts.ourSignedAt) return "COMPLETADO";
  if (facts.clientSignedAt) return "FIRMADO_CLIENTE";
  if (facts.sentToClientAt) return "ENVIADO_CLIENTE";
  return "PENDIENTE";
}
