import { ErrorPanel } from "./acceso";
import {
  clientePotencias,
  mensajeDeBase,
  type ResultadoGuardado,
} from "./potencias";

export type FilaRubro = {
  id: number;
  slug: string;
  nombre: string;
  activo: boolean;
  actualizadoEn: string;
  modelos: number;
  enLaWeb: number;
  soloAqui: number;
};

type ModeloCrudo = {
  ofrecido: boolean;
  modelo_usos: { uso_id: number }[];
};

export async function cargarRubros(): Promise<FilaRubro[]> {
  const [rubros, modelos] = await Promise.all([
    clientePotencias()
      .from("usos")
      .select("id, slug, nombre, activo, actualizado_en")
      .order("orden"),
    clientePotencias()
      .from("modelos")
      .select("ofrecido, modelo_usos(uso_id)")
      .eq("activo", true)
      .eq("modelo_usos.nivel", "recomendado"),
  ]);
  if (rubros.error || modelos.error)
    throw new ErrorPanel(
      "No se pudo cargar los rubros. Revisa tu conexión e inténtalo de nuevo.",
    );
  
  const activos = new Set(rubros.data.filter((r) => r.activo).map((r) => r.id));
  return rubros.data.map((r) => {
    const suyos = (modelos.data as ModeloCrudo[]).filter((m) =>
      m.modelo_usos.some((u) => u.uso_id === r.id),
    );
    const visibles = suyos.filter((m) => m.ofrecido);
    return {
      id: r.id,
      slug: r.slug,
      nombre: r.nombre,
      activo: r.activo,
      actualizadoEn: r.actualizado_en,
      modelos: suyos.length,
      enLaWeb: visibles.length,
      soloAqui: visibles.filter(
        (m) => !m.modelo_usos.some((u) => u.uso_id !== r.id && activos.has(u.uso_id)),
      ).length,
    };
  });
}

export async function cambiarRubroActivo(
  rubro: FilaRubro,
  activo: boolean,
): Promise<ResultadoGuardado> {
  const { data, error } = await clientePotencias()
    .from("usos")
    .update({ activo })
    .eq("id", rubro.id)
    .eq("actualizado_en", rubro.actualizadoEn)
    .select("id");
  if (error) throw new ErrorPanel(mensajeDeBase(error));
  return data.length === 0 ? "conflicto" : "guardado";
}