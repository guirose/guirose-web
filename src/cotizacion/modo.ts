import { obtenerCliente } from "./guardar";

// cómo termina la cotización: con el PDF de precios o con el mensaje de WhatsApp
export type Modo = "pdf" | "whatsapp";

const ESPERA_MAXIMA_MS = 4000;

export async function leerModo(): Promise<Modo> {
  const supabase = obtenerCliente();
  if (!supabase) return "whatsapp";

  const consulta = supabase.rpc("modo_cotizacion");
  const limite = new Promise<"tiempo">((resolver) =>
    setTimeout(() => resolver("tiempo"), ESPERA_MAXIMA_MS),
  );

  try {
    const respuesta = await Promise.race([consulta, limite]);
    if (respuesta === "tiempo" || respuesta.error) return "whatsapp";
    const dato = respuesta.data as { pdf?: unknown } | null;
    return dato?.pdf === true ? "pdf" : "whatsapp";
  } catch {
    return "whatsapp";
  }
}
