import { RUBRO_PESCA } from "@/contenido/fotosLancha.mjs";
import { ErrorPanel } from "./acceso";
import { leerFaltas, nombresDeFaltas } from "./modelos";
import {
  clientePotencias,
  mensajeDeBase,
  type Mando,
  type ResultadoGuardado,
} from "./potencias";
import { cargarRubros, type FilaRubro } from "./rubros";

// Un modelo, visto desde un rubro
export type ModeloDeRubro = {
  id: number;
  codigo: string;
  tipo: string; // "2-tiempos" o "4-tiempos"
  detalle: string; // "Mando popero - Cola 15″"
  enLaWeb: boolean;
  faltas: string[]; // lo que hay que completar en su ficha
  tambienEn: string[]; // los otros rubros activos en los que se ofrece
  conFoto: boolean; // en la embarcación de este rubro
};

export type DetalleRubro = {
  rubro: FilaRubro;
  unico: boolean; // es el único encendido
  modelos: ModeloDeRubro[]; // todos los que no están archivados
  dentro: number[]; // los que se ofrecen en este rubro
};

type Crudo = {
  id: number;
  codigo: string;
  cola: number;
  mando: Mando;
  ofrecido: boolean;
  motores: {
    id: number;
    tipo: string;
    hp: number;
    lancha_popero: string | null;
    lancha_remoto: string | null;
  };
  modelo_usos: { uso_id: number }[];
};

const MANDO: Record<Mando, string> = {
  popero: "Mando popero",
  remoto: "Control remoto",
};

export async function cargarRubro(id: number): Promise<DetalleRubro> {
  const base = clientePotencias();
  const [rubros, modelos, estados, fotos] = await Promise.all([
    cargarRubros(),
    base
      .from("modelos")
      .select(
        "id, codigo, cola, mando, ofrecido, motores!inner(id, tipo, hp, lancha_popero, lancha_remoto), modelo_usos(uso_id)",
      )
      .eq("activo", true)
      .eq("modelo_usos.nivel", "recomendado"),
    base.from("modelos_estado").select("id, faltan"),
    base.from("motor_fotos_rubro").select("motor_id, mando").eq("uso_id", id),
  ]);
  if (modelos.error || estados.error || fotos.error)
    throw new ErrorPanel(
      "No se pudo cargar el rubro. Revisa tu conexión e inténtalo de nuevo.",
    );

  const rubro = rubros.find((r) => r.id === id);
  if (!rubro) throw new ErrorPanel("No se encontró ese rubro.");

  const activos = rubros.filter((r) => r.activo);
  const faltan = new Map(
    (estados.data as { id: number; faltan: string[] | null }[]).map((e) => [
      e.id,
      e.faltan ?? [],
    ]),
  );
  const conFoto = new Set(fotos.data.map((f) => `${f.motor_id}-${f.mando}`));

  const crudos = (modelos.data as unknown as Crudo[]).sort(
    (a, b) =>
      a.motores.hp - b.motores.hp ||
      a.cola - b.cola ||
      a.codigo.localeCompare(b.codigo),
  );
  const enRubro = (m: Crudo, uso: number) =>
    m.modelo_usos.some((u) => u.uso_id === uso);

  return {
    rubro,
    unico: rubro.activo && activos.length === 1,
    dentro: crudos.filter((m) => enRubro(m, id)).map((m) => m.id),
    modelos: crudos.map((m) => {
      const { motivos, otros } = leerFaltas(faltan.get(m.id) ?? []);
      return {
        id: m.id,
        codigo: m.codigo,
        tipo: m.motores.tipo,
        detalle: `${MANDO[m.mando]} - Cola ${m.cola}″`,
        enLaWeb: m.ofrecido,
        // el rubro no cuenta como falta: se elige en esta misma pantalla
        faltas: nombresDeFaltas({
          motivos: motivos.filter((x) => x !== "uso"),
          otros,
        }),
        tambienEn: activos
          .filter((r) => r.id !== id && enRubro(m, r.id))
          .map((r) => r.nombre),
        conFoto:
          rubro.slug === RUBRO_PESCA
            ? m.motores[`lancha_${m.mando}`] !== null
            : conFoto.has(`${m.motores.id}-${m.mando}`),
      };
    }),
  };
}

// Devuelve el error del nombre, o undefined si está bien
export function errorDeNombre(nombre: string): string | undefined {
  const largo = nombre.trim().length;
  return largo < 3 || largo > 60 ? "Escribe de 3 a 60 letras." : undefined;
}

// Primero el nombre y después los modelos que cambiaron
export async function guardarRubro(
  original: DetalleRubro,
  nombre: string,
  dentro: number[],
): Promise<ResultadoGuardado> {
  const { rubro } = original;
  const base = clientePotencias();

  if (nombre.trim() !== rubro.nombre) {
    const { data, error } = await base
      .from("usos")
      .update({ nombre: nombre.trim() })
      .eq("id", rubro.id)
      .eq("actualizado_en", rubro.actualizadoEn)
      .select("id");
    if (error?.code === "23505")
      throw new ErrorPanel("Ya hay otro rubro con ese nombre.");
    if (error) throw new ErrorPanel(mensajeDeBase(error));
    if (data.length === 0) return "conflicto";
  }

  const agregar = dentro.filter((m) => !original.dentro.includes(m));
  const quitar = original.dentro.filter((m) => !dentro.includes(m));

  if (agregar.length > 0) {
    const { error } = await base.from("modelo_usos").upsert(
      agregar.map((m) => ({
        modelo_id: m,
        uso_id: rubro.id,
        nivel: "recomendado",
      })),
    );
    if (error) throw new ErrorPanel(mensajeDeBase(error));
  }
  if (quitar.length > 0) {
    const { error } = await base
      .from("modelo_usos")
      .delete()
      .eq("uso_id", rubro.id)
      .in("modelo_id", quitar);
    if (error) throw new ErrorPanel(mensajeDeBase(error));
  }
  return "guardado";
}