import { WHATSAPP_ASESOR } from "./contacto";
import { EMPRESA } from "./legal";

export type EnlaceMenu = {
  texto: string;
  href: string;
  paginas?: string[]; // en qué páginas se marca como la actual
};

// el número del asesor y, si no está configurado, el de ventas
const NUMERO = WHATSAPP_ASESOR || EMPRESA.whatsapp.replace(/\D/g, "");

export const enlaceAsesor = (mensaje: string): string =>
  `https://wa.me/${NUMERO}?text=${encodeURIComponent(mensaje)}`;

export const ASESOR = enlaceAsesor("Hola, quiero que un asesor me ayude.");

// el menú de arriba, igual en todas las páginas
export const MENU: EnlaceMenu[] = [
  {
    texto: "Motores",
    href: "/motores",
    paginas: ["/motores", "/equipamiento", "/cotizacion"],
  },
  {
    // provisional: abre WhatsApp hasta que exista su página
    texto: "Repuestos y accesorios",
    href: enlaceAsesor("Hola, quiero consultar por un repuesto."),
  },
  {
    texto: "Garantía y servicios",
    href: "/garantia",
    paginas: ["/garantia", "/preguntas-frecuentes"],
  },
  { texto: "Comunidad", href: "/comunidad", paginas: ["/comunidad"] },
  { texto: "Contacto", href: "#contacto" },
];

// las columnas del pie
export const PIE: { titulo: string; enlaces: EnlaceMenu[] }[] = [
  {
    titulo: "Motores",
    enlaces: [
      { texto: "Todos los motores", href: "/motores" },
      { texto: "2 tiempos", href: "/motores/2-tiempos" },
      { texto: "4 tiempos", href: "/motores/4-tiempos" },
    ],
  },
  {
    titulo: "Ayuda",
    enlaces: [
      { texto: "Garantía", href: "/garantia" },
      { texto: "Preguntas frecuentes", href: "/preguntas-frecuentes" },
      { texto: "Escribir a un asesor", href: ASESOR },
    ],
  },
  {
    // faltan Facebook e Instagram: se agregan aquí cuando estén sus enlaces
    titulo: "GUIROSE",
    enlaces: [
      { texto: "Nuestra comunidad", href: "/comunidad" },
      { texto: "TikTok", href: "https://www.tiktok.com/@guirose_pe" },
    ],
  },
  {
    titulo: "Legal",
    enlaces: [
      { texto: "Términos y condiciones", href: "/terminos" },
      { texto: "Política de privacidad", href: "/privacidad" },
    ],
  },
];