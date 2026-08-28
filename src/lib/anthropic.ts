import Anthropic from "@anthropic-ai/sdk";

const globalForAnthropic = globalThis as unknown as {
  anthropic: Anthropic | undefined;
};

export const anthropic =
  globalForAnthropic.anthropic ?? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

if (process.env.NODE_ENV !== "production") globalForAnthropic.anthropic = anthropic;

export type ParsedNuevaVenta = {
  client?: string;
  buyerRef?: string;
  broker?: string;
  brokerRef?: string;
  quantity?: string;
  kgPerUnit?: string;
  packingType?: string;
  additionalPacking?: string;
  quality?: string;
  cert?: string;
  certGroup?: string;
  shippingMonth?: string;
  shippingHalf?: string;
  port?: string;
  priceType?: string;
  price?: string;
  futurePosition?: string;
  notes?: string;
};

export type ParsedFijacion = {
  buyerGuess?: string;
  priceGuess?: number;
  lotCountGuess?: number;
  dateGuess?: string;
  icoLotNumbersGuess?: string[];
  suggestedContractNumber?: string;
};

export type ParsedItem = {
  type: "NUEVA_VENTA" | "FIJACION" | "NO_INTERPRETABLE";
  sourceText: string;
  confidence: "alta" | "media" | "baja";
  nuevaVenta?: ParsedNuevaVenta;
  fijacion?: ParsedFijacion;
  note?: string;
};

export type ChatImportContext = {
  today: string;
  openPositions: { contractNumber: string; client: string; unfixedLotCount: number }[];
  recentContracts: {
    client: string;
    quality: string | null;
    port: string | null;
    broker: string | null;
    packingType: string | null;
    kgPerUnit: number;
  }[];
  listOptions: Record<string, string[]>;
  shippingMonths: string[];
  futurePositions: string[];
};

const REPORT_TOOL_NAME = "report_parsed_items";

const NUEVA_VENTA_SCHEMA = {
  type: "object" as const,
  description:
    "Campos de un contrato nuevo, en lo posible usando exactamente los valores ya existentes que se listan en el contexto (cliente, broker, calidad, certificación, puerto, mes de embarque, posición de futuro). Deja un campo fuera si no hay información suficiente para inferirlo.",
  properties: {
    client: { type: "string" },
    buyerRef: { type: "string" },
    broker: { type: "string" },
    brokerRef: { type: "string" },
    quantity: { type: "string", description: "Cantidad de unidades (sacos), como string numérico" },
    kgPerUnit: { type: "string", description: "Kg por saco, como string numérico" },
    packingType: { type: "string" },
    additionalPacking: { type: "string" },
    quality: { type: "string" },
    cert: { type: "string" },
    certGroup: { type: "string" },
    shippingMonth: { type: "string", description: "Debe ser uno de los valores listados en shippingMonths" },
    shippingHalf: { type: "string", enum: ["1", "2", "full"] },
    port: { type: "string" },
    priceType: { type: "string", enum: ["DIFERENCIAL", "FIJO"] },
    price: {
      type: "string",
      description:
        "Si priceType es DIFERENCIAL, el diferencial (puede ser negativo). Si es FIJO, el precio en usd cents/lb con formato 000.00.",
    },
    futurePosition: { type: "string", description: "Debe ser uno de los valores listados en futurePositions" },
    notes: { type: "string" },
  },
};

const FIJACION_SCHEMA = {
  type: "object" as const,
  description: "Datos de una fijación contra NY sobre un contrato que ya existe.",
  properties: {
    buyerGuess: { type: "string", description: "Nombre del comprador tal como se menciona o se infiere" },
    priceGuess: { type: "number", description: "Precio de fijación en usd cents/lb" },
    lotCountGuess: { type: "integer", description: "Cantidad de lotes que se están fijando" },
    dateGuess: { type: "string", description: "Fecha de la fijación en formato YYYY-MM-DD, si se puede inferir" },
    icoLotNumbersGuess: {
      type: "array",
      items: { type: "string" },
      description: "Números ICO de lote mencionados explícitamente en el texto, si los hay",
    },
    suggestedContractNumber: {
      type: "string",
      description: "El contractNumber (de openPositions) que más probablemente corresponde a este mensaje",
    },
  },
};

const REPORT_TOOL = {
  name: REPORT_TOOL_NAME,
  description:
    "Reporta la lista de eventos de negocio (venta nueva, fijación, o no interpretable) identificados en el texto del chat.",
  input_schema: {
    type: "object" as const,
    properties: {
      items: {
        type: "array" as const,
        items: {
          type: "object" as const,
          properties: {
            type: { type: "string" as const, enum: ["NUEVA_VENTA", "FIJACION", "NO_INTERPRETABLE"] },
            sourceText: {
              type: "string" as const,
              description: "Las líneas exactas del chat que dieron origen a este evento",
            },
            confidence: { type: "string" as const, enum: ["alta", "media", "baja"] },
            nuevaVenta: NUEVA_VENTA_SCHEMA,
            fijacion: FIJACION_SCHEMA,
            note: {
              type: "string" as const,
              description: "Por qué quedó como NO_INTERPRETABLE, o cualquier advertencia sobre el resto",
            },
          },
          required: ["type", "sourceText", "confidence"],
        },
      },
    },
    required: ["items"],
  },
};

function buildSystemPrompt(context: ChatImportContext): string {
  return `Eres un asistente que lee un chat de WhatsApp de un equipo de ventas de café
verde de exportación (Colombia) y lo convierte en eventos de negocio estructurados.

Cada línea o grupo de líneas del chat puede ser:
- NUEVA_VENTA: se cerró un contrato de venta nuevo.
- FIJACION: se fijó el precio contra NY de uno o más lotes de un contrato que ya existe.
- NO_INTERPRETABLE: cualquier otra cosa (confirmaciones sueltas, tasas de cambio,
  saludos, mensajes ambiguos sin datos suficientes) — usa esto sin miedo, es preferible
  dejar algo sin interpretar a inventar datos.

El chat no tiene remitente ni marca de tiempo por línea — agrupa las líneas que
claramente hablan del mismo evento (ej. comprador en una línea, cantidad y precio en
las siguientes) usando el sentido común del dominio, no solo saltos de línea.

Reglas importantes:
- Si una venta menciona varios tramos de embarque con cantidades distintas (ej. "2,200
  bags for Oct ship" y "3,300 bags for Nov ship" en el mismo mensaje), genera un item
  NUEVA_VENTA separado por cada tramo — el formulario solo admite un mes de embarque
  por registro.
- Cuando el texto da nombres de compradores o condiciones parecidos a algo que ya
  existe (ver openPositions, recentContracts, listOptions más abajo), usa el valor
  existente tal cual (incluye errores de tipeo típicos: "Rodfhos"≈"Rothfos"), no
  inventes una variante nueva.
- Si el mensaje dice algo como "mismas condiciones de siempre" para un comprador,
  usa recentContracts para heredar puerto/broker/empaque/calidad de su contrato más
  reciente.
- Para FIJACION, si el texto menciona números ICO de lote explícitos, inclúyelos en
  icoLotNumbersGuess — son la pista más confiable para saber a qué lote aplica.
- shippingMonth debe ser uno de shippingMonths y futurePosition uno de futurePositions
  (ambos ya vienen en el formato correcto para hoy: ${context.today}).
- Nunca hagas cálculos de negocio ni confirmes nada por tu cuenta — solo extraes lo
  que el texto dice. Un humano revisa cada item antes de guardarlo.

Contexto de datos reales del sistema (úsalo para el match, no lo repitas en la salida):

openPositions (contratos con lotes sin fijar, candidatos para FIJACION):
${JSON.stringify(context.openPositions)}

recentContracts (condiciones típicas por cliente, para "mismas condiciones de siempre"):
${JSON.stringify(context.recentContracts)}

listOptions (valores ya administrados en el sistema por categoría):
${JSON.stringify(context.listOptions)}

shippingMonths válidos: ${JSON.stringify(context.shippingMonths)}
futurePositions válidos: ${JSON.stringify(context.futurePositions)}

Responde exclusivamente llamando la herramienta ${REPORT_TOOL_NAME}.`;
}

export async function parseChatMessages(
  text: string,
  context: ChatImportContext
): Promise<ParsedItem[]> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      "Falta configurar ANTHROPIC_API_KEY en el servidor para poder interpretar mensajes."
    );
  }

  const response = await anthropic.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 8192,
    system: buildSystemPrompt(context),
    messages: [{ role: "user", content: text }],
    tools: [REPORT_TOOL],
    tool_choice: { type: "tool", name: REPORT_TOOL_NAME },
  });

  const toolUse = response.content.find(
    (block): block is Anthropic.ToolUseBlock => block.type === "tool_use"
  );
  if (!toolUse) {
    throw new Error("La IA no devolvió un resultado interpretable.");
  }

  const parsed = toolUse.input as { items?: ParsedItem[] };
  return parsed.items ?? [];
}
