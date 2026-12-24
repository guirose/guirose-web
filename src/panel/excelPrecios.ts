import { ErrorPanel } from "./acceso";
import type { FilaPrecio } from "./precios";

// ---------- Lo que se lee del archivo ----------

export type FilaExcel = {
  codigo: string;
  familia: string;
  precioUsd: number | null; // null = precio vacío o 0
  especialUsd: number | null;
  especialDescartado: boolean;
  stock: number | null; // null = sin dato ("NO COMPRADO" o vacío)
  porPie: boolean; // el precio y el stock son de un solo pie: "(x pie)" en el nombre
};

export type ArchivoPrecios = {
  tipoCambio: number; // soles por dólar, de la celda "PRECIO DEL DÍA"
  filas: FilaExcel[];
  repetidos: number; // códigos que aparecían más de una vez
  otraMoneda: number; // filas que no están en dólares: se saltan
};

type Celda = unknown;

// Para comparar encabezados sin importar mayúsculas, tildes ni espacios
function limpiar(valor: Celda): string {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function esNumero(valor: Celda): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

// Lee la primera hoja del archivo (se llame como se llame) y la interpreta
export async function leerArchivo(archivo: File): Promise<ArchivoPrecios> {
  if (archivo.size > 10 * 1024 * 1024)
    throw new ErrorPanel("El archivo es demasiado grande (máximo 10 MB).");

  let datos: Celda[][];
  try {
    const { readSheet } = await import("read-excel-file/browser");
    datos = (await readSheet(archivo, { worker: false })) as Celda[][];
  } catch {
    throw new ErrorPanel(
      "No se pudo leer el archivo. Revisa que sea un Excel .xlsx.",
    );
  }
  return interpretar(datos);
}

export function interpretar(datos: Celda[][]): ArchivoPrecios {
  let cabecera = -1;
  for (let i = 0; i < Math.min(datos.length, 20); i++) {
    if (datos[i].some((c) => limpiar(c) === "ART_CODIGO")) {
      cabecera = i;
      break;
    }
  }
  if (cabecera === -1)
    throw new ErrorPanel(
      "No encuentro la columna ART_CODIGO en la primera hoja. ¿Es el archivo de la lista de precios?",
    );

  const titulos = datos[cabecera].map(limpiar);
  const columna = (nombre: string) => titulos.indexOf(nombre);
  const cCodigo = columna("ART_CODIGO");
  const cPrecio = columna("PRECIO");
  const cStock = columna("STOCK");
  const cMoneda = columna("MN");
  const cFamilia = columna("FAMILIA");
  const cNombre = columna("ART_NOMBRE");
  const cEspecial = columna("PRECIO ESPECIAL");
  const faltan = [cPrecio === -1 && "PRECIO", cStock === -1 && "STOCK"].filter(
    Boolean,
  );
  if (faltan.length > 0)
    throw new ErrorPanel(
      `Falta la columna ${faltan.join(" y ")} en la primera hoja.`,
    );

  // El tipo de cambio está arriba: la celda al lado del texto "PRECIO DEL DÍA"
  let tipoCambio: number | null = null;
  for (let i = 0; i < cabecera && tipoCambio === null; i++) {
    const fila = datos[i];
    const j = fila.findIndex((c) => limpiar(c).startsWith("PRECIO DEL DIA"));
    if (j !== -1) {
      const valor = fila.slice(j + 1).find(esNumero);
      if (valor !== undefined) tipoCambio = valor;
    }
  }
  if (tipoCambio === null || tipoCambio < 1 || tipoCambio > 10)
    throw new ErrorPanel(
      "No encuentro un tipo de cambio válido junto a «PRECIO DEL DÍA» (arriba del archivo).",
    );

  const filas: FilaExcel[] = [];
  const vistos = new Set<string>();
  let repetidos = 0;
  let otraMoneda = 0;

  for (const fila of datos.slice(cabecera + 1)) {
    const codigo = String(fila[cCodigo] ?? "")
      .trim()
      .toUpperCase();
    if (codigo === "") continue;

    // Solo se aceptan dólares: otra moneda daría un precio equivocado
    if (cMoneda !== -1 && !limpiar(fila[cMoneda]).startsWith("US")) {
      otraMoneda++;
      continue;
    }
    if (vistos.has(codigo)) {
      repetidos++;
      continue;
    }
    vistos.add(codigo);

    const precio = fila[cPrecio];
    const stock = fila[cStock];
    const precioUsd = esNumero(precio) && precio > 0 ? precio : null;

    const especial = cEspecial === -1 ? null : fila[cEspecial];
    const hayEspecial = esNumero(especial) && especial > 0;
    const especialValido =
      hayEspecial && (precioUsd === null || especial < precioUsd);

    filas.push({
      codigo,
      familia: cFamilia === -1 ? "" : String(fila[cFamilia] ?? "").trim(),
      precioUsd,
      especialUsd: especialValido ? especial : null,
      especialDescartado: hayEspecial && !especialValido,
      stock: esNumero(stock) && stock >= 0 ? Math.floor(stock) : null,
      porPie: cNombre !== -1 && /\b(X|POR) PIE\b/.test(limpiar(fila[cNombre])),
    });
  }

  if (filas.length === 0)
    throw new ErrorPanel("El archivo no tiene filas con código de producto.");
  return { tipoCambio, filas, repetidos, otraMoneda };
}

// ---------- Vista previa ----------

// Cambio de precio mayor a esto (en %) se marca como alerta
export const UMBRAL_ALERTA = 30;

export type Cambio = {
  fila: FilaPrecio;
  precioAntes: number | null;
  precioNuevo: number | null; // null = el archivo no trae precio válido
  stockAntes: number | null;
  stockNuevo: number | null; // null = sin dato: el stock actual no se toca
  porcentaje: number | null; // variación del precio, si había uno antes
  especial: PrecioEspecial | null;
  porPie: { pies: number; precio: number } | null; // soles por pie
  alerta: string | null; // por qué merece una mirada
};

export type PrecioEspecial = {
  normal: number | null;
  descuento: number | null;
};

export type VistaPrevia = {
  tipoCambio: number;
  cambios: Cambio[]; // lo que se guardaría
  sinCambios: number; // coinciden con lo que ya está guardado
  faltanEnArchivo: FilaPrecio[]; // están en el catálogo con código ERP pero no en el archivo
  sinCodigoErp: number; // productos del catálogo sin código: no se pueden cruzar
  conEspecial: number;
  especialesDescartados: number;
  sinLargo: FilaPrecio[]; // se venden por pie, pero al accesorio le falta el largo
  sinMarcar: FilaPrecio[];
  fueraDelCatalogo: Record<string, number>; // del archivo, por familia
  repetidos: number;
  otraMoneda: number;
};

// Dólares a soles en céntimos enteros, así 70489.965 siempre redondea igual
export function aSoles(usd: number, tipoCambio: number): number {
  const centavosUsd = Math.round(usd * 100);
  const milesimas = Math.round(tipoCambio * 1000);
  return Math.round((centavosUsd * milesimas) / 1000) / 100;
}

export function armarVista(
  archivo: ArchivoPrecios,
  catalogo: FilaPrecio[],
): VistaPrevia {
  const delArchivo = new Map(archivo.filas.map((f) => [f.codigo, f]));
  const usados = new Set<string>();
  const cambios: Cambio[] = [];
  const faltanEnArchivo: FilaPrecio[] = [];
  const sinLargo: FilaPrecio[] = [];
  const sinMarcar: FilaPrecio[] = [];
  let sinCambios = 0;
  let sinCodigoErp = 0;
  let conEspecial = 0;
  let especialesDescartados = 0;

  for (const fila of catalogo) {
    if (!fila.erpId) {
      sinCodigoErp++;
      continue;
    }
    const codigo = fila.erpId.trim().toUpperCase();
    const excel = delArchivo.get(codigo);
    if (!excel) {
      faltanEnArchivo.push(fila);
      continue;
    }
    usados.add(codigo);

    // Lo que se vende por pie se multiplica por el largo del accesorio
    if (excel.porPie && !fila.pies) {
      sinLargo.push(fila);
      continue;
    }
    if (excel.porPie && !fila.porPie) sinMarcar.push(fila);
    const veces = excel.porPie && fila.pies ? fila.pies : 1;
    const stockNuevo =
      excel.stock === null ? null : Math.floor(excel.stock / veces);

    // Si hay precio especial válido, ese es el precio; si no, el normal
    const precioUsd = excel.especialUsd ?? excel.precioUsd;
    const precioNuevo =
      precioUsd === null ? null : aSoles(precioUsd * veces, archivo.tipoCambio);
    const normal =
      excel.precioUsd === null
        ? null
        : aSoles(excel.precioUsd * veces, archivo.tipoCambio);
    const especial: PrecioEspecial | null =
      excel.especialUsd === null
        ? null
        : {
            normal,
            descuento:
              excel.precioUsd === null
                ? null
                : (1 - excel.especialUsd / excel.precioUsd) * 100,
          };
    if (especial) conEspecial++;
    if (excel.especialDescartado) especialesDescartados++;
    const precioCambia =
      precioNuevo !== null &&
      (fila.precio === null || Math.abs(fila.precio - precioNuevo) >= 0.005);
    const stockCambia = stockNuevo !== null && stockNuevo !== fila.stock;

    // Un producto sin precio ni stock nuevo no aporta nada que guardar
    if (!precioCambia && !stockCambia) {
      sinCambios++;
      continue;
    }

    const porcentaje =
      precioCambia && fila.precio !== null && precioNuevo !== null
        ? ((precioNuevo - fila.precio) / fila.precio) * 100
        : null;

    // Los precios de prueba son inventados compararlos con los reales no avisa nada
    let alerta: string | null = null;
    if (
      porcentaje !== null &&
      fila.origen !== "prueba" &&
      Math.abs(porcentaje) >= UMBRAL_ALERTA
    )
      alerta = `El precio ${porcentaje > 0 ? "sube" : "baja"} ${Math.abs(
        Math.round(porcentaje),
      )}%`;
    else if (precioUsd === null && fila.precio === null)
      alerta = "El archivo no trae precio y el producto sigue sin precio";

    cambios.push({
      fila,
      precioAntes: fila.precio,
      precioNuevo: precioCambia ? precioNuevo : null,
      stockAntes: fila.stock,
      stockNuevo: stockCambia ? stockNuevo : null,
      porcentaje,
      especial,
      porPie:
        excel.porPie && precioUsd !== null
          ? { pies: veces, precio: aSoles(precioUsd, archivo.tipoCambio) }
          : null,
      alerta,
    });
  }

  const fueraDelCatalogo: Record<string, number> = {};
  for (const f of archivo.filas) {
    if (usados.has(f.codigo)) continue;
    const clave = f.familia || "Sin familia";
    fueraDelCatalogo[clave] = (fueraDelCatalogo[clave] ?? 0) + 1;
  }

  return {
    tipoCambio: archivo.tipoCambio,
    cambios,
    sinCambios,
    faltanEnArchivo,
    sinCodigoErp,
    conEspecial,
    especialesDescartados,
    sinLargo,
    sinMarcar,
    fueraDelCatalogo,
    repetidos: archivo.repetidos,
    otraMoneda: archivo.otraMoneda,
  };
}

export function filasParaGuardar(vista: VistaPrevia) {
  return vista.cambios.map((c) => {
    const datos: Record<string, number> = {};
    datos[c.fila.tipo === "modelo" ? "modelo_id" : "accesorio_id"] = c.fila.id;
    if (c.precioNuevo !== null) datos.precio = c.precioNuevo;
    if (c.stockNuevo !== null) datos.stock = c.stockNuevo;
    return datos;
  });
}