/**
 * Un contrato anulado (status CANCELADO) queda inservible: no se edita y
 * ninguna funcionalidad nueva se puede registrar sobre él (fijaciones,
 * PSS, forwards, números ICO, distribución de lotes, documentos). Cada
 * ruta que mute algo relacionado a un contrato valida esto contra el
 * `status` del contrato ya cargado — este archivo solo centraliza el
 * mensaje para que sea consistente en toda la app.
 */
export const CONTRACT_VOIDED_ERROR =
  "Este contrato está anulado y no se puede modificar.";

export function isContractVoided(status: string) {
  return status === "CANCELADO";
}
