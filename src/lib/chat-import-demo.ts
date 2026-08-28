import type { ParsedItem } from "@/lib/anthropic";

/**
 * Used only while ANTHROPIC_API_KEY isn't configured yet — a fixed set of
 * items (drawn from a real sample chat) so /contratos/importar-chat can be
 * demoed end-to-end. The candidate resolution in the parse route still runs
 * for real against the live database, so the "Fijación" cards are genuine,
 * only the "interpretation" step itself is canned.
 */
export const DEMO_ITEMS: ParsedItem[] = [
  {
    type: "NUEVA_VENTA",
    sourceText:
      "COL Excelso EP5%\n2,200 bags for Oct ship\nPrice at + 72 over\nFOB Buenaventura\nTo USA Market\nPF And PSS as usual",
    confidence: "media",
    nuevaVenta: {
      client: "Mitsui & CO",
      quantity: "2200",
      kgPerUnit: "70",
      quality: "Excelso EP",
      priceType: "DIFERENCIAL",
      price: "72",
      shippingMonth: "Oct 26",
      port: "Buenaventura",
    },
  },
  {
    type: "NUEVA_VENTA",
    sourceText: "Venta de 2 lotes sup 19 para sep at 80 a Rajab mismas condiciones de siempre",
    confidence: "baja",
    nuevaVenta: {
      client: "Especiales Rajab",
      quantity: "2",
      quality: "Supremo 19",
      priceType: "DIFERENCIAL",
      price: "80",
      shippingMonth: "Sep 26",
    },
  },
  {
    type: "FIJACION",
    sourceText: "Mitsui fijado\nBB3I-76-C377-4400 1 lote a 332.5\nBuyer: Mitsui",
    confidence: "alta",
    fijacion: {
      buyerGuess: "Mitsui",
      priceGuess: 332.5,
      lotCountGuess: 1,
    },
  },
  {
    type: "FIJACION",
    sourceText: "Rodfhos fijado\n3 lots at 334,50\n89070",
    confidence: "alta",
    fijacion: {
      buyerGuess: "Rothfos",
      priceGuess: 334.5,
      lotCountGuess: 3,
      suggestedContractNumber: undefined,
    },
  },
  {
    type: "FIJACION",
    sourceText: "Pergamino CT 21735 x 165 sacos y 21736 x 120 sacos. Total 285\n331\nFijado",
    confidence: "media",
    fijacion: {
      priceGuess: 331,
      lotCountGuess: 2,
      icoLotNumbersGuess: ["21735", "21736"],
    },
  },
  {
    type: "NO_INTERPRETABLE",
    sourceText: "Dólar para los 3 Xts\nTe confirmo dólar 3046",
    confidence: "alta",
    note: "Es una tasa de cambio, no una venta ni una fijación.",
  },
];
