import { masGrande } from "@/contenido/accesorios";
import type { Equipamiento, GrupoDeMedidas, GrupoDeOpciones, ItemEquipamiento } from "@/contenido/equipamiento";
import type { TipoMotor } from "@/contenido/motores";
import { USO_UNICO } from "@/contenido/usos";

export const CONSULTAR = "consultar";
export const SIN = "sin";
export const MAX_CANTIDAD = 5;
export const VERSION = 2;

// lo elegido por el cliente
export type Seleccion = {
  version: number;
  tipo: TipoMotor;
  modelo: string;
  medidas: Record<string, string>;
  extensiones: Record<string, number>;
  extConsultar: boolean;
  agregados: string[];
  uso?: string;
};

export const claveDe = (item: ItemEquipamiento): string =>
  item.clave;

export function seleccionInicial(
  tipo: TipoMotor,
  modelo: string,
  grupos: GrupoDeMedidas[],
  elegibles: GrupoDeOpciones[] = [],
): Seleccion {
  return {
    version: VERSION,
    tipo,
    modelo,
    medidas: Object.fromEntries([
      ...grupos
        .filter((g) => g.grupo !== "extension")
        .map((g) => [g.grupo, claveDe(masGrande(g.opciones))]),
      ...elegibles.map((g) => [g.grupo, SIN]),
    ]),
    extensiones: {},
    extConsultar: false,
    agregados: [],
    ...(USO_UNICO ? { uso: USO_UNICO.slug } : {}),
  };
}

export function ajustarSeleccion(
  guardada: Seleccion,
  base: Seleccion,
  grupos: GrupoDeMedidas[],
  opcionales: ItemEquipamiento[],
  elegibles: GrupoDeOpciones[] = [],
): Seleccion {
  const clavesDe = (g?: GrupoDeMedidas) => new Set(g?.opciones.map(claveDe));

  const medidas = { ...base.medidas };
  for (const g of grupos) {
    if (g.grupo === "extension") continue;
    const valor = guardada.medidas[g.grupo];
    if (valor === CONSULTAR || (valor !== undefined && clavesDe(g).has(valor))) {
      medidas[g.grupo] = valor;
    }
  }

  for (const g of elegibles) {
    const valor = guardada.medidas[g.grupo];
    const claves = new Set(g.opciones.map(claveDe));
    if (
      valor === SIN ||
      valor === CONSULTAR ||
      (valor !== undefined && claves.has(valor))
    ) {
      medidas[g.grupo] = valor;
    }
  }

  const clavesExtension = clavesDe(grupos.find((g) => g.grupo === "extension"));
  const extensiones = Object.fromEntries(
    Object.entries(guardada.extensiones).filter(([clave]) =>
      clavesExtension.has(clave),
    ),
  );

  const clavesOpcionales = new Set(opcionales.map(claveDe));
  const agregados = guardada.agregados.filter((c) => clavesOpcionales.has(c));

  return { ...guardada, medidas, extensiones, agregados, uso: guardada.uso ?? base.uso };
}


// Lo que el cliente eligió, revisado contra el equipamiento de hoy, para la pantalla de datos
// Ahí ya no se elige: si una medida dejó de existir queda "por consultar", nunca se cambia por otra
export function seleccionVigente(
  guardada: Seleccion,
  equipo: Equipamiento | undefined,
): Seleccion {
  const grupos = equipo?.ofrece.medidas ?? [];
  const elegibles = equipo?.elegibles ?? [];
  const inicial = seleccionInicial(
    guardada.tipo,
    guardada.modelo,
    grupos,
    elegibles,
  );
  const base: Seleccion = {
    ...inicial,
    medidas: Object.fromEntries(
      Object.entries(inicial.medidas).map(([grupo, valor]) => [
        grupo,
        valor === SIN ? SIN : CONSULTAR,
      ]),
    ),
  };
  return ajustarSeleccion(
    guardada,
    base,
    grupos,
    equipo?.agregar ?? [],
    elegibles,
  );
}