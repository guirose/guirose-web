import { EMPRESA } from "./legal";

// Texto de la hoja de términos del PDF de la cotización
// PROVISIONAL: lo que dice [entre corchetes] lo confirman ventas y el asesor legal antes de usar precios reales

export type PuntoPdf = { titulo: string; texto: string };

export type TablaGarantia = {
  encabezados: string[];
  filas: string[][];
};

// garantía de Mercury según el tipo de motor y el uso (misma información que la página /garantia)
export const TABLA_GARANTIA: TablaGarantia = {
  encabezados: ["Motor", "Uso comercial", "Uso recreacional"],
  filas: [
    ["4 tiempos", "2 años o 1,000 horas", "3 años"],
    ["2 tiempos", "1 año o 500 horas", "1 año"],
  ],
};

// el punto de la garantía lleva la tabla debajo de su texto
export const PUNTO_CON_TABLA = 6;

const contacto = EMPRESA.correo
  ? `Escríbenos por WhatsApp ${EMPRESA.whatsapp} o al correo ${EMPRESA.correo}.`
  : `Escríbenos por WhatsApp ${EMPRESA.whatsapp}.`;

export function puntosTerminos(diasValidez: number): PuntoPdf[] {
  return [
    {
      titulo: "Qué es esta cotización",
      texto:
        "Es un precio de referencia, no una venta ni una reserva. Cotizar es gratis y no te obliga a comprar. Antes de que pagues, tu asesor te confirma por escrito el precio, el stock y la entrega.",
    },
    {
      titulo: "Precios",
      texto:
        "Los precios están en soles e incluyen IGV. Son los de la fecha y hora que dice la hoja 1 y pueden cambiar sin aviso. [Confirmar con ventas: soles o dólares]",
    },
    {
      titulo: "Vigencia",
      texto: `La cotización vale hasta la fecha que dice la hoja 1 (${diasValidez} días desde que la pediste). Pasada esa fecha, pide una nueva.`,
    },
    {
      titulo: "Stock y entrega",
      texto:
        "El stock se confirma al momento de pagar. El plazo de entrega se cuenta desde que GUIROSE confirma tu pago y te lo indica tu asesor por escrito. El envío y la instalación no están incluidos.",
    },
    {
      titulo: "Cómo pagar",
      texto: `Paga solo a cuentas a nombre de ${EMPRESA.razonSocial}: [banco, número de cuenta y CCI por confirmar]. Ningún trabajador te pedirá depositar en una cuenta personal. Si alguien lo hace, no pagues y avísanos. Recibirás boleta o factura.`,
    },
    {
      titulo: "Garantía Mercury",
      texto:
        "Los motores tienen garantía de Mercury Marine según su uso, sumada a la garantía legal del Código del Consumidor. Para pedirla necesitas el comprobante, el número de serie y la fecha de compra.",
    },
    {
      titulo: "Cambios y devoluciones",
      texto:
        "Si el producto no tiene defecto, puedes pedir un cambio dentro de los 7 días con el producto sin uso y completo. Si tiene un defecto, se aplica la garantía.",
    },
    {
      titulo: "Atención y reclamos",
      texto: `${contacto} También puedes usar el Libro de Reclamaciones virtual. Estos términos se rigen por las leyes del Perú.`,
    },
  ];
}

// línea de datos de la empresa que va al pie de las hojas 2 y 3 (sin la web si todavía no existe)
export const DATOS_EMPRESA = [
  EMPRESA.razonSocial,
  `RUC ${EMPRESA.ruc}`,
  `WhatsApp ${EMPRESA.whatsapp}`,
  ...(EMPRESA.web ? [EMPRESA.web] : []),
].join(" - ");