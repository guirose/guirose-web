import { EMPRESA } from "./legal";

// Texto de la hoja de términos del PDF de la cotización
// Son las condiciones de GUIROSE: aquí no se nombra ninguna marca
// PROVISIONAL: el asesor legal lo revisa antes de usar precios reales

export type GrupoTerminos = { tema: string; puntos: string[] };

export const TERMINOS: GrupoTerminos[] = [
  {
    tema: "Pagos",
    puntos: [
      "Es responsabilidad del cliente realizar sus pagos a través de los medios de pago establecidos por la ley, directamente en las cuentas bancarias de GUIROSE.",
      "No se aceptan ni tendrán validez los depósitos, transferencias y/o entregas de dinero realizados directamente a personal de GUIROSE o a terceros. GUIROSE no se hace responsable de tales transacciones y, en consecuencia, la operación será considerada como NO CANCELADA.",
    ],
  },
  {
    tema: "Entrega",
    puntos: [
      "El plazo de entrega comenzará a contarse a partir de la conformidad de GUIROSE respecto a la forma de pago establecida según lo acordado entre el cliente y el distribuidor.",
      "Los reclamos por falta de algún accesorio del motor solo serán válidos hasta 15 días calendario después de la entrega del producto.",
    ],
  },
  {
    tema: "Garantía",
    puntos: [
      "GUIROSE se compromete a adherirse a las políticas de garantía establecidas por el representante oficial de la marca en el Perú.",
      "Para que la garantía pueda aplicarse, el propietario debe ingresar el producto, de manera inmediata, a un servicio técnico autorizado e informar sobre la falla detectada.",
      "La garantía se inhabilita si se efectuaron modificaciones o cambios sobre los sistemas, mecanismos o partes del producto original.",
    ],
  },
  {
    tema: "Instalación",
    puntos: [
      "El cliente asume plena responsabilidad, a su exclusivo costo, riesgo y cargo, por la instalación o transformación del motor fuera de borda.",
      "GUIROSE no será responsable, bajo ninguna circunstancia, de los aspectos relacionados con el diseño, los aspectos técnicos ni la garantía vinculada a dicha instalación o transformación.",
    ],
  },
];

// línea de datos de la empresa que va al pie de las hojas 2, 3 y 4 (sin la web si todavía no existe)
export const DATOS_EMPRESA = [
  EMPRESA.razonSocial,
  `RUC ${EMPRESA.ruc}`,
  `WhatsApp ${EMPRESA.whatsapp}`,
  ...(EMPRESA.web ? [EMPRESA.web] : []),
].join(" - ");