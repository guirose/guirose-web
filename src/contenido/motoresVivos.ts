import { fotoStorage } from "./fotos";
import { LINEAS, type Motor, type TipoMotor, type Variante } from "./motores";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLAVE_PUBLICABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const ESPERA_MAXIMA_MS = 5000;

type FilaVariante = {
  codigo: string;
  peso_kg: number | null;
  foto: string | null;
  foto_lancha: string | null;
};

export type FilaMotor = {
  tipo: string;
  hp: number;
  linea: string;
  descripcion: string;
  datos_tipo: string;
  cilindros: string;
  valvulas: string | null;
  cilindrada: string;
  rango_rpm: string;
  relacion: string;
  aceite: string | null;
  foto: string | null;
  foto_lancha: string | null;
  modelos: FilaVariante[];
};

const COLUMNAS =
  "tipo,hp,linea,descripcion,datos_tipo,cilindros,valvulas,cilindrada,rango_rpm,relacion,aceite,foto,foto_lancha,modelos(codigo,peso_kg,foto,foto_lancha)";

// Pide los datos de hoy. Si algo falla devuelve una lista vacía y la web sigue con lo publicado
export async function leerMotoresVivos(
  tipo: TipoMotor,
  potencias: number[],
): Promise<FilaMotor[]> {
  if (!URL_SUPABASE || !CLAVE_PUBLICABLE) return [];
  const filtro = new URLSearchParams({
    select: COLUMNAS,
    tipo: `eq.${tipo}`,
    hp: `in.(${potencias.join(",")})`,
  });
  try {
    const respuesta = await fetch(`${URL_SUPABASE}/rest/v1/motores?${filtro}`, {
      headers: { apikey: CLAVE_PUBLICABLE },
      cache: "no-store",
      signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
    });
    if (!respuesta.ok) return [];
    const filas: unknown = await respuesta.json();
    return Array.isArray(filas) ? (filas as FilaMotor[]) : [];
  } catch {
    return [];
  }
}

function fusionarVariante(v: Variante, fila?: FilaVariante): Variante {
  if (!fila) return v;
  return {
    ...v,
    peso: Number(fila.peso_kg) || v.peso,
    foto: fila.foto ?? undefined,
    fotoLancha: fila.foto_lancha ?? undefined,
  };
}

// Toma el motor publicado y le pone encima los datos de hoy
export function fusionar(motor: Motor, fila: FilaMotor): Motor {
  return {
    ...motor,
    linea: LINEAS.find((l) => l === fila.linea) ?? motor.linea,
    descripcion: fila.descripcion,
    datos: {
      ...motor.datos,
      tipoMotor: fila.datos_tipo,
      cilindros: fila.cilindros,
      valvulas: fila.valvulas ?? undefined,
      cilindrada: fila.cilindrada,
      rango: fila.rango_rpm,
      relacion: fila.relacion,
      aceite: fila.aceite ?? undefined,
    },
    foto: fila.foto ?? undefined,
    fotoLancha: fila.foto_lancha ?? undefined,
    variantes: motor.variantes.map((v) =>
      fusionarVariante(
        v,
        fila.modelos.find((m) => m.codigo === v.codigo),
      ),
    ),
  };
}

const fotosDe = (motor: Motor): string[] =>
  [motor, ...motor.variantes]
    .flatMap((x) => [fotoStorage(x.foto), fotoStorage(x.fotoLancha)])
    .filter((direccion) => direccion !== undefined);

// Descarga las fotos nuevas antes de mostrarlas, para que el cambio no deje un hueco en blanco
export async function precargarFotos(
  antes: Motor[],
  despues: Motor[],
): Promise<void> {
  const conocidas = new Set(antes.flatMap(fotosDe));
  const nuevas = despues.flatMap(fotosDe).filter((f) => !conocidas.has(f));
  await Promise.race([
    Promise.allSettled(
      nuevas.map((direccion) => {
        const imagen = new Image();
        imagen.src = direccion;
        return imagen.decode();
      }),
    ),
    // como mucho espera 3 segundos
    new Promise((listo) => setTimeout(listo, 3000)),
  ]);
}