import catalogo from "./catalogo.json";
import { fotoStorage } from "./fotos";

export type TipoMotor = "2-tiempos" | "4-tiempos";

export type Linea = "SeaPro" | "FourStroke" | "TwoStroke";

export type Control = "Mando popero" | "Control remoto";
export type Inclinacion = "Manual" | "Eléctrica" | "Gas Asistido";
export type Altura = 15 | 20 | 25; // pulgadas
export type Arranque = "Manual" | "Eléctrico";

// modelo
export type Variante = {
  codigo: string;
  altura: Altura;
  peso: number; // kg
  control: Control;
  inclinacion: Inclinacion;
  usos: string[];
  foto?: string; // la propia del modelo o la de su mando
  lanchas: { rubro: string; foto: string }[]; // en la embarcación: una por rubro
};

// Datos que comparten los modelos de una misma potencia
export type DatosMotor = {
  tipoMotor: string;
  cilindros: string;
  valvulas?: string; // 2 tiempo no tiene
  cilindrada: string;
  arranque: Arranque;
  rango: string;
  relacion: string;
  aceite?: string; // 2 tiempos no tiene
};

export type FilaFicha = {
  etiqueta: string;
  valor: string;
};

export type Motor = {
  tipo: TipoMotor;
  hp: number;
  linea: Linea;
  descripcion: string; // propio de cada potencia
  datos: DatosMotor;
  variantes: Variante[];
  foto?: string; // la de la tarjeta del catálogo
};

export const TIPOS_MOTOR: TipoMotor[] = ["2-tiempos", "4-tiempos"];

export const esTipoMotor = (valor: string): valor is TipoMotor =>
  TIPOS_MOTOR.some((tipo) => tipo === valor);

export const LINEAS: readonly Linea[] = ["SeaPro", "FourStroke", "TwoStroke"];
const CONTROLES: readonly Control[] = ["Mando popero", "Control remoto"];
const INCLINACIONES: readonly Inclinacion[] = [
  "Manual",
  "Eléctrica",
  "Gas Asistido",
];
const ALTURAS: readonly Altura[] = [15, 20, 25];
const ARRANQUES: readonly Arranque[] = ["Manual", "Eléctrico"];

function esUno<T>(lista: readonly T[], valor: unknown): valor is T {
  return lista.includes(valor as T);
}

type VarianteCruda = (typeof catalogo.motores)[number]["variantes"][number] & {
  foto?: string;
};
type MotorCrudo = Omit<(typeof catalogo.motores)[number], "variantes"> & {
  foto?: string;
  variantes: VarianteCruda[];
};

function leerMotor(m: MotorCrudo): Motor {
  const error = (detalle: string) =>
    new Error(
      `catalogo.json, ${m.tipo} ${m.hp} HP: ${detalle} (vuelve a correr npm run catalogo)`,
    );

  if (!esTipoMotor(m.tipo)) throw error(`tipo "${m.tipo}" desconocido`);
  if (!esUno(LINEAS, m.linea)) throw error(`línea "${m.linea}" desconocida`);
  if (!esUno(ARRANQUES, m.datos.arranque))
    throw error(`arranque "${m.datos.arranque}" desconocido`);
  if (m.variantes.length === 0) throw error("no tiene modelos");

  const variantes = m.variantes.map((x): Variante => {
    if (!esUno(ALTURAS, x.altura))
      throw error(`${x.codigo}: cola ${x.altura} no válida`);
    if (!esUno(CONTROLES, x.control))
      throw error(`${x.codigo}: mando "${x.control}" desconocido`);
    if (!esUno(INCLINACIONES, x.inclinacion))
      throw error(`${x.codigo}: elevación "${x.inclinacion}" desconocida`);
    return {
      codigo: x.codigo,
      altura: x.altura,
      peso: x.peso,
      control: x.control,
      inclinacion: x.inclinacion,
      usos: x.usos,
      lanchas: x.lanchas,
      ...(x.foto ? { foto: x.foto } : {}),
    };
  });

  return {
    tipo: m.tipo,
    hp: m.hp,
    linea: m.linea,
    descripcion: m.descripcion,
    datos: { ...m.datos, arranque: m.datos.arranque },
    variantes,
    ...(m.foto ? { foto: m.foto } : {}),
  };
}

// Solo están los motores activos y sus modelos ofrecidos
export const motores: Motor[] = catalogo.motores.map(leerMotor);

// Búsquedas

export const slugDe = (motor: Motor): string => `${motor.hp}-hp`;

export const rutaDe = (motor: Motor): string =>
  `/motores/${motor.tipo}/${slugDe(motor)}`;

export const motoresDe = (tipo: TipoMotor): Motor[] =>
  motores.filter((m) => m.tipo === tipo);

export const buscarMotor = (tipo: TipoMotor, slug: string): Motor | undefined =>
  motores.find((m) => m.tipo === tipo && slugDe(m) === slug);

export const infoTipo: Record<
  TipoMotor,
  { nombre: string; titulo: string; subtitulo: string }
> = {
  "2-tiempos": {
    nombre: "2 tiempos",
    titulo: "Motores 2 tiempos",
    subtitulo: "Mayor eficiencia, mayor control",
  },
  "4-tiempos": {
    nombre: "4 tiempos",
    titulo: "Motores 4 tiempos",
    subtitulo: "Más potencia, menos consumo",
  },
};

// Identificadores
export const idDe = (motor: Motor): string => `${motor.tipo}-${slugDe(motor)}`;

// Carpeta de fotos de cada tipo
const carpetaFotos: Record<TipoMotor, string> = {
  "2-tiempos": "2T",
  "4-tiempos": "4T",
};

// Foto del motor
// Con un modelo: la propia o la de su mando. Sin modelo: la de la tarjeta del catálogo
// Si no hay ninguna, la imagen que viene con el sitio
export const fotoDe = (motor: Motor, variante?: Variante): string =>
  fotoStorage(variante ? variante.foto : motor.foto) ??
  `/imagenes/${carpetaFotos[motor.tipo]}/${slugDe(motor)}.png`;


export type FotoTarjeta = { nota: string; foto: string };
export const NOTA_DOS_MANDOS = "Popero o remoto";

export function fotosTarjeta(motor: Motor): FotoTarjeta[] {
  const mandos = CONTROLES.filter((mando) =>
    ofrecidas(motor).some((v) => v.control === mando),
  );
  const fotos = mandos.flatMap((mando) => {
    const foto = fotoStorage(
      ofrecidas(motor).find((v) => v.control === mando && v.foto)?.foto,
    );
    return foto ? [{ nota: mando, foto }] : [];
  });
  if (mandos.length > 1 && fotos.length === mandos.length) return fotos;
  return [
    {
      nota: mandos.length > 1 ? NOTA_DOS_MANDOS : mandos[0],
      foto: fotoDe(motor),
    },
  ];
}

// Es la del rubro elegido. Si falta, no se usa la de otro: se muestra solo el motor
export const fotoLanchaDe = (
  variante: Variante,
  uso: string | null,
): string | undefined =>
  fotoStorage(variante.lanchas.find((l) => l.rubro === uso)?.foto);

// Características base
export const fichaDe = (motor: Motor): FilaFicha[] => {
  const d = motor.datos;
  return [
    { etiqueta: "Potencia", valor: `${motor.hp} HP` },
    { etiqueta: "Tipo de motor", valor: d.tipoMotor },
    { etiqueta: "Cilindros", valor: d.cilindros },
    ...(d.valvulas ? [{ etiqueta: "Válvulas", valor: d.valvulas }] : []),
    { etiqueta: "Cilindrada", valor: d.cilindrada },
    { etiqueta: "Sistema de arranque", valor: d.arranque },
    { etiqueta: "Color", valor: "Negro" },
    { etiqueta: "Rango de operación", valor: d.rango },
    { etiqueta: "Relación de transmisión", valor: d.relacion },
    ...(d.aceite ? [{ etiqueta: "Aceite del motor", valor: d.aceite }] : []),
  ];
};

// formato kg
const kg = (n: number): string => String(n).replace(".", ",");

// rango kg
export const rangoPeso = (motor: Motor): string => {
  const pesos = ofrecidas(motor).map((x) => x.peso);
  const min = Math.min(...pesos);
  const max = Math.max(...pesos);
  return min === max ? `${kg(min)} kg` : `${kg(min)} - ${kg(max)} kg`;
};

export const rangoAltura = (motor: Motor): string => {
  const alturas = [...new Set(ofrecidas(motor).map((x) => x.altura))].sort(
    (a, b) => a - b,
  );
  return alturas.length === 1
    ? `${alturas[0]}″`
    : `${alturas[0]}-${alturas[alturas.length - 1]}″`;
};

// peso del modelo
export const pesoDe = (variante: Variante): string => `${kg(variante.peso)} kg`;

// La potencia anterior y la siguiente, entre las de la actividad elegida
export const vecinosDe = (motor: Motor, uso: string | null) => {
  const lista = motoresDe(motor.tipo)
    .flatMap((m) => {
      const suyo = motorPara(m, uso);
      return suyo ? [{ hp: m.hp, href: rutaPara(m, suyo) }] : [];
    })
    .sort((a, b) => a.hp - b.hp);
  return {
    anterior: lista.filter((v) => v.hp < motor.hp).at(-1),
    siguiente: lista.find((v) => v.hp > motor.hp),
  };
};

// Todos los rubros en los que se ofrece un motor
export const usosDe = (motor: Motor): string[] => [
  ...new Set(motor.variantes.flatMap((v) => v.usos)),
];

// buscar una variante por su codigo dentro de un tipo de motor
export const buscarVariante = (
  tipo: TipoMotor,
  codigo: string,
): { motor: Motor; variante: Variante } | undefined => {
  for (const motor of motoresDe(tipo)) {
    const variante = motor.variantes.find((x) => x.codigo === codigo);
    if (variante) return { motor, variante };
  }
  return undefined;
};

export const ofrecidas = (motor: Motor): Variante[] => motor.variantes;

// Modelos que se ofrecen actualmente
export const seOfrece = (motor: Motor, variante: Variante): boolean =>
  ofrecidas(motor).some((x) => x.codigo === variante.codigo);

// pagina de equipamiento por cada modelo ofrecido
export const variantesOfrecidas = (): { tipo: TipoMotor; codigo: string }[] =>
  motores.flatMap((m) =>
    ofrecidas(m).map((x) => ({ tipo: m.tipo, codigo: x.codigo })),
  );

// una página por modelo ofrecido
export const slugModelo = (variante: Variante): string =>
  variante.codigo.toLowerCase();

// Elección de mando
export const tieneDosMandos = (motor: Motor): boolean =>
  ofrecidas(motor).length > 1;

// pagina de cada modelo con su mando
export const rutaModelo = (motor: Motor, variante: Variante): string =>
  tieneDosMandos(motor)
    ? `${rutaDe(motor)}/${slugModelo(variante)}`
    : rutaDe(motor);

export function motorPara(motor: Motor, uso: string | null): Motor | undefined {
  if (!uso) return motor;
  const variantes = motor.variantes.filter((v) => v.usos.includes(uso));
  if (variantes.length === 0) return undefined;
  if (variantes.length === motor.variantes.length) return motor;
  const foto = variantes.find((v) => v.foto)?.foto ?? motor.foto;
  return { ...motor, variantes, foto};
}

export const rutaPara = (motor: Motor, filtrado: Motor): string =>
  filtrado.variantes.length === 1
    ? rutaModelo(motor, filtrado.variantes[0])
    : rutaDe(motor);

export const buscarModelo = (
  tipo: TipoMotor,
  slug: string,
  modelo: string,
): { motor: Motor; variante: Variante } | undefined => {
  const motor = buscarMotor(tipo, slug);
  if (!motor) return undefined;
  const variante = ofrecidas(motor).find((x) => slugModelo(x) === modelo);
  return variante ? { motor, variante } : undefined;
};