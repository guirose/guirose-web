import { ErrorPanel } from "./acceso";
import {
  etiquetaModelo,
  nombresDeFaltas,
  unir,
  type FilaModelo,
} from "./modelos";
import { clientePanel } from "./supabase";

// ---------- Qué se puede hacer ----------

export type Disponibilidad = "disponible" | "consultar" | "agotado";

export const OPCIONES_DISPONIBILIDAD: {
  clave: Disponibilidad;
  texto: string;
}[] = [
  { clave: "disponible", texto: "Disponible" },
  { clave: "consultar", texto: "Consultar" },
  { clave: "agotado", texto: "Agotado" },
];

// Cada acción es un tipo distinto "disponibilidad" además lleva el valor elegido
export type Accion =
  | { tipo: "mostrar" }
  | { tipo: "quitarWeb" }
  | { tipo: "archivar" }
  | { tipo: "restaurar" }
  | { tipo: "disponibilidad"; valor: Disponibilidad };

// Lo que se escribe en la tabla "modelos" para cada acción
function cambioDe(accion: Accion): Record<string, boolean | string> {
  switch (accion.tipo) {
    case "mostrar":
      return { ofrecido: true };
    case "quitarWeb":
      return { ofrecido: false };
    // Un modelo archivado no puede estar en la web
    case "archivar":
      return { activo: false, ofrecido: false };
    // Al restaurar vuelve como borrador, nunca directo a la web
    case "restaurar":
      return { activo: true, ofrecido: false };
    case "disponibilidad":
      return { disponibilidad: accion.valor };
  }
}

// Los modelos a los que de verdad se les cambia algo
export function afectadas(filas: FilaModelo[], accion: Accion): FilaModelo[] {
  if (accion.tipo !== "disponibilidad") return filas;
  return filas.filter((f) => f.disponibilidadClave !== accion.valor);
}

export type Permitidas = {
  mostrar: boolean;
  quitarWeb: boolean;
  archivar: boolean;
  restaurar: boolean;
  disponibilidad: boolean;
  // Por qué no se puede mostrar en la web (sale vació si se puede)
  motivoMostrar: string;
};

// Agrupa los códigos que comparten la misma razón: "A y B: les falta X"
function frasesPorRazon(razones: [FilaModelo, string][]): string[] {
  const grupos = new Map<string, FilaModelo[]>();
  for (const [fila, razon] of razones)
    grupos.set(razon, [...(grupos.get(razon) ?? []), fila]);
  return [...grupos.entries()].map(([razon, lista]) => {
    const codigos = unir(lista.map(etiquetaModelo), "y");
    return `${codigos}: ${razon}`;
  });
}

// Decide qué botones se pueden usar según los modelos elegidos
export function permitidas(elegidas: FilaModelo[]): Permitidas {
  const todos = (estado: FilaModelo["estado"]) =>
    elegidas.length > 0 && elegidas.every((f) => f.estado === estado);
  const ninguno = elegidas.length === 0;
  const sinArchivados =
    !ninguno && elegidas.every((f) => f.estado !== "archivado");

  const razones: [FilaModelo, string][] = [];
  for (const f of elegidas) {
    if (f.estado === "archivado") razones.push([f, "está archivado"]);
    else if (f.estado === "web") razones.push([f, "ya está en la web"]);
    else if (!f.listo) {
      const faltas = unir(nombresDeFaltas(f), "y");
      razones.push([f, `le falta ${faltas}`]);
    }
  }
  const motivoMostrar =
    razones.length === 0
      ? ""
      : `«Mostrar en la web» no está disponible. ${frasesPorRazon(razones).join("; ")}.`;

  return {
    mostrar: !ninguno && razones.length === 0,
    quitarWeb: todos("web"),
    archivar: sinArchivados,
    restaurar: todos("archivado"),
    disponibilidad: sinArchivados,
    motivoMostrar,
  };
}

// ---------- Guardar en la base de datos ----------

export type Resultado = {
  cambiados: number[]; // se guardaron
  conflictos: number[]; // otra persona los cambió antes
  fallos: { id: number; mensaje: string }[]; // la base los rechazó
};

export async function aplicarLote(
  filas: FilaModelo[],
  accion: Accion,
): Promise<Resultado> {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );

  const cambio = cambioDe(accion);
  const resultado: Resultado = { cambiados: [], conflictos: [], fallos: [] };

  await Promise.all(
    afectadas(filas, accion).map(async (f) => {
      const { data, error } = await supabase
        .from("modelos")
        .update(cambio)
        .eq("id", f.id)
        .eq("actualizado_en", f.actualizadoEn)
        .select("id");
      if (error) {
        const mensaje =
          error.code === "P0001" ? error.message : "No se pudo guardar.";
        resultado.fallos.push({ id: f.id, mensaje });
      } else if (!data || data.length === 0) {
        resultado.conflictos.push(f.id);
      } else {
        resultado.cambiados.push(f.id);
      }
    }),
  );
  return resultado;
}

// ---------- Textos ----------

export function cuantos(n: number): string {
  return n === 1 ? "1 modelo" : `${n} modelos`;
}

export type Aviso = { tipo: "ok" | "aviso"; lineas: string[] };

// El mensaje que se muestra al terminar
export function avisoDeResultado(
  accion: Accion,
  intentadas: FilaModelo[],
  r: Resultado,
  falloActualizar: boolean,
): Aviso {
  const n = r.cambiados.length;
  const lineas: string[] = [];

  if (n > 0) {
    switch (accion.tipo) {
      case "mostrar":
        lineas.push(
          `${cuantos(n)} ${n === 1 ? "se muestra" : "se muestran"} en la web. Se publica solo en 5 a 15 minutos.`,
        );
        break;
      case "quitarWeb":
        lineas.push(
          `${cuantos(n)} ${n === 1 ? "salió" : "salieron"} de la web. Se actualiza solo en 5 a 15 minutos.`,
        );
        break;
      case "archivar":
        lineas.push(`${cuantos(n)} ${n === 1 ? "archivado" : "archivados"}.`);
        break;
      case "restaurar":
        lineas.push(
          `${cuantos(n)} ${n === 1 ? "restaurado" : "restaurados"} como borrador.`,
        );
        break;
      case "disponibilidad": {
        const texto = OPCIONES_DISPONIBILIDAD.find(
          (o) => o.clave === accion.valor,
        )?.texto;
        lineas.push(`Disponibilidad cambiada a «${texto}» en ${cuantos(n)}.`);
        break;
      }
    }
  }

  const porId = new Map(intentadas.map((f) => [f.id, f]));
  const nombre = (id: number) => {
    const f = porId.get(id);
    return f ? etiquetaModelo(f) : `#${id}`;
  };

  if (r.conflictos.length > 0)
    lineas.push(
      `Otra persona cambió ${unir(r.conflictos.map(nombre), "y")} antes que tú, así que no se tocó. La lista ya se actualizó: revisa y vuelve a intentar.`,
    );
  for (const f of r.fallos) lineas.push(`${nombre(f.id)}: ${f.mensaje}`);
  if (n === 0 && r.conflictos.length === 0 && r.fallos.length === 0)
    lineas.push("No había nada que cambiar.");
  if (falloActualizar)
    lineas.push(
      "No se pudo actualizar la lista. Recarga la página para verla al día.",
    );

  const todoBien =
    r.conflictos.length === 0 && r.fallos.length === 0 && !falloActualizar;
  return { tipo: todoBien ? "ok" : "aviso", lineas };
}