import { ErrorPanel } from "./acceso";
import { clientePanel } from "./supabase";
import { ruta } from "@/ruta";

export const ENLACE_COMPILACIONES =
  "https://github.com/guirose/guirose-web/actions";

// Las cuatro situaciones en que puede estar la web
export type Situacion =
  | "al-dia" // lo que ven los clientes es lo mismo que hay en la base
  | "pendientes" // hay cambios y se publicarán solos
  | "publicando" // ya se pidió publicar y se espera el resultado
  | "sin-confirmar"; // se pidió hace mucho (o GitHub lo rechazó) y no llegó

export type Resumen = {
  situacion: Situacion;
  sinPublicar: number; // cuántos cambios del historial aún no están en la web
  generadoEn: string | null; // cuándo se armó la web que ven los clientes
  pedidaEn: string | null; // cuándo se pidió la última publicación
  minutosDesdePedida: number | null;
  rechazada: boolean; // GitHub no aceptó el pedido (no se llegó a compilar)
};

// Pasados estos minutos sin que la web cambie, se deja de decir "publicando"
export const MINUTOS_PARA_SIN_CONFIRMAR = 15;

type Sello = { version: number; generadoEn: string | null };

type Ultima = {
  id: number;
  hasta: number;
  estado: number | null;
  pedida_en: string;
};

type EstadoDeLaBase = {
  version_base: number;
  ultima: Ultima | null;
  ahora: string;
};

async function leerSello(): Promise<Sello> {
  const noSePudo = new ErrorPanel(
    "No se pudo leer la versión publicada de la web. Revisa tu conexión.",
  );
  let respuesta: Response;
  try {
    respuesta = await fetch(
      `${ruta("/version-catalogo.json")}?v=${Date.now()}`,
      {
        cache: "no-store",
      },
    );
  } catch {
    throw noSePudo;
  }
  if (!respuesta.ok) throw noSePudo;
  const dato: unknown = await respuesta.json().catch(() => null);
  if (
    typeof dato !== "object" ||
    dato === null ||
    typeof (dato as { version?: unknown }).version !== "number"
  )
    throw noSePudo;
  const { version, generado } = dato as { version: number; generado?: unknown };
  return {
    version,
    generadoEn: typeof generado === "string" ? generado : null,
  };
}

export function situacionDe(entrada: {
  sinPublicar: number;
  selloVersion: number;
  ultima: Ultima | null;
  ahora: string;
}): Pick<Resumen, "situacion" | "minutosDesdePedida" | "rechazada"> {
  const { sinPublicar, selloVersion, ultima, ahora } = entrada;
  const minutos = ultima
    ? Math.max(
        0,
        Math.floor(
          (new Date(ahora).getTime() - new Date(ultima.pedida_en).getTime()) /
            60000,
        ),
      )
    : null;
  const rechazada =
    ultima !== null && ultima.estado !== null && ultima.estado !== 204;

  if (sinPublicar === 0)
    return {
      situacion: "al-dia",
      minutosDesdePedida: minutos,
      rechazada: false,
    };

  const hayPedido = ultima !== null && ultima.hasta > selloVersion;
  if (!hayPedido)
    return {
      situacion: "pendientes",
      minutosDesdePedida: minutos,
      rechazada: false,
    };

  if (rechazada || (minutos ?? 0) >= MINUTOS_PARA_SIN_CONFIRMAR)
    return {
      situacion: "sin-confirmar",
      minutosDesdePedida: minutos,
      rechazada,
    };

  return {
    situacion: "publicando",
    minutosDesdePedida: minutos,
    rechazada: false,
  };
}

export async function cargarResumen(): Promise<Resumen> {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );

  const sello = await leerSello();

  const [estado, cuenta] = await Promise.all([
    supabase.rpc("estado_publicacion"),
    supabase
      .from("catalogo_historial")
      .select("id", { count: "exact", head: true })
      .gt("id", sello.version),
  ]);

  if (estado.error)
    throw new ErrorPanel(
      estado.error.code === "42501"
        ? estado.error.message
        : "No se pudo comprobar el estado de la publicación.",
    );
  if (cuenta.error || cuenta.count === null)
    throw new ErrorPanel("No se pudo contar los cambios sin publicar.");

  const base = estado.data as EstadoDeLaBase;
  const sinPublicar = cuenta.count;
  const { situacion, minutosDesdePedida, rechazada } = situacionDe({
    sinPublicar,
    selloVersion: sello.version,
    ultima: base.ultima,
    ahora: base.ahora,
  });

  return {
    situacion,
    sinPublicar,
    generadoEn: sello.generadoEn,
    pedidaEn: base.ultima?.pedida_en ?? null,
    minutosDesdePedida,
    rechazada,
  };
}

export async function pedirPublicacion(): Promise<void> {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );
  const { error } = await supabase.rpc("publicar_ahora");
  if (error)
    throw new ErrorPanel(
      error.code === "P0001" || error.code === "42501"
        ? error.message
        : "No se pudo pedir la publicación. Inténtalo de nuevo.",
    );
}

// ---------- Textos ----------

export function hace(minutos: number): string {
  if (minutos < 1) return "hace un momento";
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  return `hace ${horas} h`;
}

export function cuantosCambios(n: number): string {
  return n === 1 ? "1 cambio" : `${n} cambios`;
}

const ZONA = "America/Lima";

export function horaLima(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: ZONA,
  });
}

export function fechaHoraLima(iso: string): string {
  return new Date(iso).toLocaleString("es-PE", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: ZONA,
  });
}