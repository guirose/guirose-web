import catalogo from "./catalogo.json";
import { esTipoMotor, type TipoMotor } from "./motores";

// Tipos
export const CATEGORIAS = [
  "incluido",
  "obligatorio",
  "medida",
  "opcional",
] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const GRUPOS = ["helice", "cable", "llave", "extension", "bateria"] as const;
export type GrupoMedida = (typeof GRUPOS)[number];

// cantidad que decide el cliente
export type Cantidad = number | "elige";

export const MATERIALES = ["aluminio", "acero-inox"] as const;
export type Material = (typeof MATERIALES)[number];

export const SISTEMAS = ["propulsion", "control", "alimentacion", "electrico"] as const;
export type Sistema = (typeof SISTEMAS)[number];

export type ItemEquipamiento = {
  clave: string;
  descripcion: string;
  categoria: Categoria;
  cantidad: Cantidad;
  grupo?: GrupoMedida;
  // datos ordenados del accesorio (los llena el asesor en la base)
  familia?: string; // helice, cable-aceleracion, chapa, tacometro…
  sistema?: Sistema; // propulsion, control, electrico o alimentacion
  ordenFamilia: number; // orden de la familia dentro de su sistema
  nombre?: string; // nombre para la web ("Hélice de acero inoxidable")
  marca?: string;
  variante?: string; // 3X15.6X13, SC1000, Con sensor…
  material?: Material; // solo hélices
  pies?: number;
  foto?: string;
};

export type EquipamientoModelo = {
  tipo: TipoMotor;
  modelo: string;
  items: ItemEquipamiento[];
};

// el cliente elgie una opcion o varias en las extensiones
export type GrupoDeMedidas = {
  grupo: GrupoMedida;
  titulo: string;
  seleccion: "una" | "varias";
  pregunta?: string;
  opciones: ItemEquipamiento[];
};

export type GrupoDeOpciones = {
  grupo: GrupoMedida;
  titulo: string;
  opciones:ItemEquipamiento[];
}

export type Equipamiento = {
  tipo: TipoMotor;
  modelo: string;
  ofrece: {
    incluido: ItemEquipamiento[];
    obligatorio: ItemEquipamiento[];
    medidas: GrupoDeMedidas[];
  };
  agregar: ItemEquipamiento[];
  elegibles: GrupoDeOpciones[];
  porSistema: EquipamientoPorSistema;
};


export type BloqueSistema = {
  sistema: Sistema;
  titulo: string;
  medidas: GrupoDeMedidas[]; // lo que el cliente elige (cable, llave, extensiones)
  opcionales: ItemEquipamiento[]; // lo que puede agregar (batería)
  elegibles: GrupoDeOpciones[]; // lo que puede agregar eligiendo una opcion (por ejemplo batería)
  incluidos: ItemEquipamiento[]; // lo que ya viene con el motor, sin costo
  necesarios: ItemEquipamiento[]; // lo obligatorio: el motor lo necesita y se cotiza aparte
};

export type EquipamientoPorSistema = {
  motor: Pick<BloqueSistema, "medidas" | "elegibles" | "incluidos" | "necesarios">;
  sistemas: BloqueSistema[];
};

type ItemCrudo = {
  clave: string;
  descripcion: string;
  categoria: string;
  cantidad: number | string;
  grupo?: string;
  familia?: string;
  sistema?: string;
  ordenFamilia: number;
  nombre?: string;
  marca?: string;
  variante?: string;
  material?: string;
  pies?: number;
  foto?: string;
};
type ModeloCrudo = { tipo: string; modelo: string; items: ItemCrudo[] };

function esUno<T extends string>(
  lista: readonly T[],
  valor: unknown,
): valor is T {
  return (
    typeof valor === "string" && (lista as readonly string[]).includes(valor)
  );
}

function leerItem(item: ItemCrudo, modelo: string): ItemEquipamiento {
  const error = (detalle: string) =>
    new Error(`catalogo.json, ${modelo}, "${item.descripcion}": ${detalle}`);

  if (!item.clave)
    throw error("falta la clave (vuelve a correr npm run catalogo)");
  if (!esUno(CATEGORIAS, item.categoria))
    throw error(`categoria "${item.categoria}" desconocida`);

  let cantidad: Cantidad;
  if (item.cantidad === "elige") cantidad = "elige";
  else if (typeof item.cantidad === "number") cantidad = item.cantidad;
  else throw error(`cantidad "${item.cantidad}" no valida`);

  const leido: ItemEquipamiento = {
    clave: item.clave,
    descripcion: item.descripcion,
    categoria: item.categoria,
    cantidad,
    ordenFamilia: item.ordenFamilia,
  };

  if (item.categoria === "medida") {
    if (!esUno(GRUPOS, item.grupo))
      throw error(`grupo "${item.grupo}" desconocido`);
    leido.grupo = item.grupo;
  }
  if (item.categoria === "opcional" && item.grupo) {
    if (!esUno(GRUPOS, item.grupo))
      throw error(`grupo "${item.grupo}" desconocido`);
    leido.grupo = item.grupo;
  }
  if (item.sistema !== undefined) {
    if (!esUno(SISTEMAS, item.sistema))
      throw error(`sistema "${item.sistema}" desconocido`);
    leido.sistema = item.sistema;
  }
  if (item.familia) leido.familia = item.familia;
  if (item.nombre) leido.nombre = item.nombre;
  if (item.marca) leido.marca = item.marca;
  if (item.variante) leido.variante = item.variante;
  if (item.foto) leido.foto = item.foto;
  if (item.pies !== undefined) leido.pies = item.pies;
  if (item.material !== undefined) {
    if (!esUno(MATERIALES, item.material))
      throw error(`material "${item.material}" desconocido`);
    leido.material = item.material;
  }
  return leido;
}

export function leerModelo(m: ModeloCrudo): EquipamientoModelo {
  if (!esTipoMotor(m.tipo))
    throw new Error(`catalogo.json: tipo "${m.tipo}" desconocido`);
  return {
    tipo: m.tipo,
    modelo: m.modelo,
    items: m.items.map((i) => leerItem(i, m.modelo)),
  };
}

// se valida una sola vez, si pasa algo raro falla aquí
export const equipamientos: EquipamientoModelo[] = (
  catalogo.equipamiento as ModeloCrudo[]
).map(leerModelo);

// grupo de medidas
const INFO_GRUPO: Record<
  GrupoMedida,
  { titulo: string; seleccion: "una" | "varias"; pregunta?: string }
> = {
  helice: { titulo: "Hélice", seleccion: "una" },
  cable: { titulo: "Cable de aceleración y cambios", seleccion: "una" },
  llave: { titulo: "Arnés de control", seleccion: "una" },
  extension: {
    titulo: "Extensión de arnés",
    seleccion: "varias",
    pregunta: "¿El arnés te queda corto?",
  },
  bateria: { titulo: "Batería Bosch", seleccion: "una" },
};

// Título cuando el grupo es un opcional con opciones
const TITULO_OPCIONES: Record<GrupoMedida, string> = {
  helice: "Hélice",
  cable: "Cable de aceleración y cambios",
  llave: "Arnés de control",
  extension: "Extensión de arnés",
  bateria: "Batería",
};

// sistemas
const INFO_SISTEMA: Record<Sistema, { titulo: string }> = {
  propulsion: { titulo: "Sistema de propulsión" },
  control: { titulo: "Sistema de control" },
  electrico: { titulo: "Sistema eléctrico" },
  alimentacion: { titulo: "Sistema de alimentación" },
};

const porFamilia = (a: ItemEquipamiento, b: ItemEquipamiento) =>
  a.ordenFamilia - b.ordenFamilia;

// Reparte el equipamiento en el motor y en cada sistema
function agruparPorSistema(
  ofrece: Equipamiento["ofrece"],
  agregar: ItemEquipamiento[],
  elegibles: GrupoDeOpciones[],
): EquipamientoPorSistema {
  const de = (items: ItemEquipamiento[], sistema?: Sistema) =>
    items.filter((i) => i.sistema === sistema).sort(porFamilia);

  const sistemas: BloqueSistema[] = SISTEMAS.map((sistema) => ({
    sistema,
    titulo: INFO_SISTEMA[sistema].titulo,
    medidas: ofrece.medidas.filter((g) => g.opciones[0].sistema === sistema),
    opcionales: agregar.filter((i) => i.sistema === sistema).sort(porFamilia),
    elegibles: elegibles.filter((g) => g.opciones[0].sistema === sistema),
    incluidos: de(ofrece.incluido, sistema),
    necesarios: de(ofrece.obligatorio, sistema),
  })).filter(
    (b) => b.medidas.length + b.opcionales.length + b.elegibles.length + b.incluidos.length + b.necesarios.length > 0,
  );

  return {
    // lo que no tiene sistema va con el motor
    motor: {
      medidas: ofrece.medidas.filter((g) => !g.opciones[0].sistema),
      elegibles: elegibles.filter((g) => !g.opciones[0].sistema),
      incluidos: de(ofrece.incluido),
      necesarios: de(ofrece.obligatorio),
    },
    sistemas,
  };
}

//Ordena la lista de un modelo en lo que ya viene, lo que se elige y lo que se puede agregar
export function armarEquipamiento(m: EquipamientoModelo): Equipamiento {
  const de = (categoria: Categoria) =>
    m.items.filter((i) => i.categoria === categoria);

  const medidas: GrupoDeMedidas[] = GRUPOS.map((grupo) => ({
    grupo,
    ...INFO_GRUPO[grupo],
    opciones: m.items.filter(
      (i) => i.categoria === "medida" && i.grupo === grupo,
    ),
  })).filter((g) => g.opciones.length > 0);

  const ofrece = {
    incluido: de("incluido"),
    obligatorio: de("obligatorio"),
    medidas,
  };
  const gruposDeMedida = new Set(medidas.map((g) => g.grupo));
  const elegibles: GrupoDeOpciones[] = GRUPOS.map((grupo) => ({
    grupo,
    titulo: TITULO_OPCIONES[grupo],
    opciones: de("opcional").filter((i) => i.grupo === grupo),
  })).filter((g) => g.opciones.length >=2 && !gruposDeMedida.has(g.grupo));
  const clavesElegibles = new Set(
    elegibles.flatMap((g) => g.opciones.map((o) => o.clave)),
  );
  const agregar = de("opcional").filter((i) => !clavesElegibles.has(i.clave));

  return {
    tipo: m.tipo,
    modelo: m.modelo,
    ofrece,
    agregar,
    elegibles,
    porSistema: agruparPorSistema(ofrece, agregar, elegibles),
  };
}

export const equipamientoDe = (
  tipo: TipoMotor,
  codigo: string,
): Equipamiento | undefined => {
  const m = equipamientos.find((e) => e.tipo === tipo && e.modelo === codigo);
  return m && armarEquipamiento(m);
}

export const tieneEquipamiento = (tipo: TipoMotor, codigo: string): boolean =>
  equipamientos.some((e) => e.tipo === tipo && e.modelo === codigo);