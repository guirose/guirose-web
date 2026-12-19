import { ErrorPanel } from "./acceso";
import { leerPrecio } from "./precios";
import { clientePanel } from "./supabase";

export type TipoKit = "kit" | "servicio";
export type TipoMotorKit = "" | "2-tiempos" | "4-tiempos";

// Una fila de la lista de kits y servicios
export type FilaKit = {
  id: number;
  codigo: string;
  nombre: string;
  tipo: TipoKit;
  tipoMotor: string | null;
  hp: number | null;
  activo: boolean;
  valor: number | null; // vacío si falta algún precio
  piezas: number;
};

export type PiezaKit = {
  erpId: string;
  descripcion: string;
  cantidad: number;
  precioUnitario: number | null;
};

// Un kit o servicio completo, para editarlo
export type Kit = {
  id: number;
  codigo: string;
  nombre: string;
  tipo: TipoKit;
  tipoMotor: string | null;
  hp: number | null;
  precio: number | null;
  activo: boolean;
  actualizadoEn: string;
  piezas: PiezaKit[];
};

// Lo que la persona escribe en la ventana (todo en texto, se revisa al guardar)
export type BorradorPieza = {
  clave: string; // solo para que React distinga las filas
  erpId: string;
  descripcion: string;
  cantidad: string;
  precio: string;
};

export type BorradorKit = {
  codigo: string;
  nombre: string;
  tipo: TipoKit;
  tipoMotor: TipoMotorKit;
  hp: string;
  precio: string;
  activo: boolean;
  piezas: BorradorPieza[];
};

// Los errores que la persona sí debe leer tal cual vienen de la base
export function errorDeLaBase(
  error: { code?: string; message: string },
  porDefecto: string,
): ErrorPanel {
  return new ErrorPanel(
    error.code === "42501" || error.code === "P0001"
      ? error.message
      : porDefecto,
  );
}

export function cliente() {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );
  return supabase;
}

type FilaBase = {
  id: number;
  codigo: string;
  nombre: string;
  tipo: TipoKit;
  tipo_motor: string | null;
  hp: number | null;
  activo: boolean;
  valor: number | string | null;
  piezas: number | string;
};

export async function cargarKits(): Promise<FilaKit[]> {
  const { data, error } = await cliente().rpc("kits_panel");
  if (error) throw errorDeLaBase(error, "No se pudieron cargar los kits.");
  return (data as FilaBase[]).map((f) => ({
    id: f.id,
    codigo: f.codigo,
    nombre: f.nombre,
    tipo: f.tipo,
    tipoMotor: f.tipo_motor,
    hp: f.hp,
    activo: f.activo,
    valor: f.valor === null ? null : Number(f.valor),
    piezas: Number(f.piezas),
  }));
}

type KitBase = {
  id: number;
  codigo: string;
  nombre: string;
  tipo: TipoKit;
  tipo_motor: string | null;
  hp: number | null;
  precio: number | string | null;
  activo: boolean;
  actualizado_en: string;
  piezas: {
    erp_id: string;
    descripcion: string;
    cantidad: number;
    precio_unitario: number | string | null;
  }[];
};

export async function cargarKit(id: number): Promise<Kit> {
  const { data, error } = await cliente().rpc("kit_panel", { p_id: id });
  if (error) throw errorDeLaBase(error, "No se pudo cargar el kit.");
  const k = data as KitBase;
  return {
    id: k.id,
    codigo: k.codigo,
    nombre: k.nombre,
    tipo: k.tipo,
    tipoMotor: k.tipo_motor,
    hp: k.hp,
    precio: k.precio === null ? null : Number(k.precio),
    activo: k.activo,
    actualizadoEn: k.actualizado_en,
    piezas: k.piezas.map((p) => ({
      erpId: p.erp_id,
      descripcion: p.descripcion,
      cantidad: p.cantidad,
      precioUnitario:
        p.precio_unitario === null ? null : Number(p.precio_unitario),
    })),
  };
}

let contador = 0;
export function claveNueva(): string {
  contador += 1;
  return `pieza-${contador}`;
}

export function piezaVacia(): BorradorPieza {
  return {
    clave: claveNueva(),
    erpId: "",
    descripcion: "",
    cantidad: "1",
    precio: "",
  };
}

export function borradorVacio(): BorradorKit {
  return {
    codigo: "",
    nombre: "",
    tipo: "kit",
    tipoMotor: "",
    hp: "",
    precio: "",
    activo: false,
    piezas: [piezaVacia()],
  };
}

export function borradorDe(k: Kit): BorradorKit {
  return {
    codigo: k.codigo,
    nombre: k.nombre,
    tipo: k.tipo,
    tipoMotor: (k.tipoMotor ?? "") as TipoMotorKit,
    hp: k.hp === null ? "" : String(k.hp),
    precio: k.precio === null ? "" : k.precio.toFixed(2),
    activo: k.activo,
    piezas: k.piezas.map((p) => ({
      clave: claveNueva(),
      erpId: p.erpId,
      descripcion: p.descripcion,
      cantidad: String(p.cantidad),
      precio: p.precioUnitario === null ? "" : p.precioUnitario.toFixed(2),
    })),
  };
}

// Los errores de cada campo; vacío si todo está bien
export type ErroresKit = {
  codigo?: string;
  nombre?: string;
  hp?: string;
  precio?: string;
  piezas?: string;
  // errores por fila de pieza, por su clave
  filas: Record<string, string>;
};

export function revisarKit(b: BorradorKit): ErroresKit {
  const e: ErroresKit = { filas: {} };
  if (!/^[A-Za-z0-9-]{3,30}$/.test(b.codigo.trim()))
    e.codigo = "Usa de 3 a 30 letras, números o guiones, sin espacios.";
  const nombre = b.nombre.trim();
  if (nombre.length < 3 || nombre.length > 80)
    e.nombre = "Escribe un nombre de 3 a 80 letras.";
  if (b.hp.trim() !== "" && !/^[1-9]\d{0,3}$/.test(b.hp.trim()))
    e.hp = "Escribe un número entero, por ejemplo 60. Déjalo vacío para todas.";

  if (b.tipo === "servicio") {
    // El precio del servicio puede quedar vacío: sin precio no se podrá ofrecer
    if (b.precio.trim() !== "" && leerPrecio(b.precio) === null)
      e.precio = "Escribe un precio mayor que cero, con hasta 2 decimales.";
  } else {
    if (b.piezas.length === 0) e.piezas = "Agrega al menos una pieza.";
    for (const p of b.piezas) {
      const cantidad = Number(p.cantidad);
      if (p.erpId.trim().length < 3 || p.erpId.trim().length > 30)
        e.filas[p.clave] = "Escribe el código ERP de la pieza.";
      else if (
        p.descripcion.trim().length < 3 ||
        p.descripcion.trim().length > 120
      )
        e.filas[p.clave] = "Escribe la descripción de la pieza.";
      else if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 99)
        e.filas[p.clave] = "La cantidad es un número entero del 1 al 99.";
      else if (p.precio.trim() !== "" && leerPrecio(p.precio) === null)
        e.filas[p.clave] =
          "El precio es un número mayor que cero, con hasta 2 decimales.";
    }
  }
  return e;
}

export function hayErrores(e: ErroresKit): boolean {
  return (
    !!(e.codigo || e.nombre || e.hp || e.precio || e.piezas) ||
    Object.keys(e.filas).length > 0
  );
}

// Lo que vale el kit con lo escrito ahora y vacío si falta algún precio
export function valorDelBorrador(b: BorradorKit): number | null {
  if (b.tipo === "servicio") return leerPrecio(b.precio);
  if (b.piezas.length === 0) return null;
  let suma = 0;
  for (const p of b.piezas) {
    const precio = leerPrecio(p.precio);
    const cantidad = Number(p.cantidad);
    if (precio === null || !Number.isInteger(cantidad)) return null;
    suma += Math.round(precio * 100) * cantidad;
  }
  return suma / 100;
}

// Guarda un kit nuevo (id vacío) o los cambios de uno que ya existe
export async function guardarKit(
  id: number | null,
  b: BorradorKit,
  actualizadoEn: string | null,
): Promise<void> {
  const datos = {
    codigo: b.codigo.trim().toUpperCase(),
    nombre: b.nombre.trim(),
    tipo: b.tipo,
    tipo_motor: b.tipoMotor,
    hp: b.hp.trim(),
    precio: b.tipo === "servicio" ? (leerPrecio(b.precio) ?? "") : "",
    activo: b.activo,
    piezas:
      b.tipo === "kit"
        ? b.piezas.map((p) => ({
            erp_id: p.erpId.trim(),
            descripcion: p.descripcion.trim(),
            cantidad: Number(p.cantidad),
            precio_unitario: leerPrecio(p.precio) ?? "",
          }))
        : [],
  };
  const { error } = await cliente().rpc("guardar_kit", {
    p_id: id,
    p_datos: datos,
    p_actualizado_en: actualizadoEn,
  });
  if (error) throw errorDeLaBase(error, "No se pudo guardar el kit.");
}

export function textoAplica(tipoMotor: string | null, hp: number | null) {
  const motor =
    tipoMotor === "2-tiempos"
      ? "2 tiempos"
      : tipoMotor === "4-tiempos"
        ? "4 tiempos"
        : "Todos los motores";
  return hp === null ? motor : `${motor} de ${hp} HP`;
}