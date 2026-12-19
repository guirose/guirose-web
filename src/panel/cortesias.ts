import { cliente, errorDeLaBase, type TipoKit } from "./kits";

export type CortesiaAgregada = {
  id: number;
  codigo: string;
  nombre: string;
  tipo: TipoKit;
  valor: number;
  agregadaEn: string;
  agregadaPor: string | null;
};

export type CortesiaOfrecible = {
  id: number;
  codigo: string;
  nombre: string;
  tipo: TipoKit;
  valor: number | null; // vacío si falta algún precio
  cabe: boolean; // si entra en lo que queda del tope
};

export type Cortesias = {
  total: number | null;
  tope: number | null;
  usado: number;
  disponible: number | null;
  motivo: string | null; // por qué no se pueden agregar, si es el caso
  agregadas: CortesiaAgregada[];
  ofrecibles: CortesiaOfrecible[];
};

type Base = {
  total: number | string | null;
  tope: number | string | null;
  usado: number | string;
  disponible: number | string | null;
  motivo: string | null;
  agregadas: {
    id: number;
    codigo: string;
    nombre: string;
    tipo: TipoKit;
    valor: number | string;
    agregada_en: string;
    agregada_por: string | null;
  }[];
  ofrecibles: {
    id: number;
    codigo: string;
    nombre: string;
    tipo: TipoKit;
    valor: number | string | null;
    cabe: boolean;
  }[];
};

const num = (v: number | string | null) => (v === null ? null : Number(v));

export async function cargarCortesias(
  cotizacionId: string,
): Promise<Cortesias> {
  const { data, error } = await cliente().rpc("cortesias_panel", {
    p_cotizacion: cotizacionId,
  });
  if (error) throw errorDeLaBase(error, "No se pudieron cargar las cortesías.");
  const d = data as Base;
  return {
    total: num(d.total),
    tope: num(d.tope),
    usado: Number(d.usado),
    disponible: num(d.disponible),
    motivo: d.motivo,
    agregadas: d.agregadas.map((a) => ({
      id: a.id,
      codigo: a.codigo,
      nombre: a.nombre,
      tipo: a.tipo,
      valor: Number(a.valor),
      agregadaEn: a.agregada_en,
      agregadaPor: a.agregada_por,
    })),
    ofrecibles: d.ofrecibles.map((o) => ({
      id: o.id,
      codigo: o.codigo,
      nombre: o.nombre,
      tipo: o.tipo,
      valor: num(o.valor),
      cabe: o.cabe,
    })),
  };
}

export async function agregarCortesia(
  cotizacionId: string,
  kitId: number,
): Promise<void> {
  const { error } = await cliente().rpc("agregar_cortesia", {
    p_cotizacion: cotizacionId,
    p_kit: kitId,
  });
  if (error) throw errorDeLaBase(error, "No se pudo agregar la cortesía.");
}

export async function quitarCortesia(id: number): Promise<void> {
  const { error } = await cliente().rpc("quitar_cortesia", { p_id: id });
  if (error) throw errorDeLaBase(error, "No se pudo quitar la cortesía.");
}