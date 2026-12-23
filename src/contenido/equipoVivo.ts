import { armarItems, COLUMNAS_EQUIPO } from "./armarItems.mjs";
import { leerModelo, type EquipamientoModelo } from "./equipamiento";
import type { TipoMotor } from "./motores";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLAVE_PUBLICABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const ESPERA_MAXIMA_MS = 5000;

type FilaMotor = {
  modelos: { modelo_accesorios: Parameters<typeof armarItems>[0] }[];
};

export async function leerEquipoVivo(
  tipo: TipoMotor,
  modelo: string,
): Promise<EquipamientoModelo | null> {
  if (!URL_SUPABASE || !CLAVE_PUBLICABLE) return null;
  const filtro = new URLSearchParams({
    select: `modelos!inner(codigo,${COLUMNAS_EQUIPO})`,
    tipo: `eq.${tipo}`,
    "modelos.codigo": `eq.${modelo}`,
  });
  try {
    const respuesta = await fetch(`${URL_SUPABASE}/rest/v1/motores?${filtro}`, {
      headers: { apikey: CLAVE_PUBLICABLE },
      cache: "no-store",
      signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
    });
    if (!respuesta.ok) return null;
    const filas = (await respuesta.json()) as FilaMotor[];
    const encontrado = filas[0]?.modelos[0];
    if (!encontrado) return null;
    const { items, errores } = armarItems(encontrado.modelo_accesorios);
    if (errores.length > 0) return null;
    return leerModelo({ tipo, modelo, items });
  } catch {
    return null;
  }
}
