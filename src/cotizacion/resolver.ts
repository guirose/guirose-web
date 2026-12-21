import {
  describirItem,
  detalleBateria,
  detalleIncluido,
  esBateria,
  etiquetaCompleta,
  tamanoOpcion,
} from "@/contenido/accesorios";
import {
  equipamientoDe,
  type GrupoDeMedidas,
  type ItemEquipamiento,
  type GrupoDeOpciones,
  type Sistema,
} from "@/contenido/equipamiento";
import {
  motoresDe,
  seOfrece,
  type Altura,
  type Motor,
  type TipoMotor,
  type Variante,
} from "@/contenido/motores";
import { nombreDeUso } from "@/contenido/usos";
import { claveDe, CONSULTAR, type Seleccion } from "./seleccion";

// tarjeta del resumen
export type LineaResumen = {
  clave: string;
  etiqueta: "Medida" | "Extensión" | "Opcional";
  nombre: string;
  detalle?: string;
  lista?: { texto: string; cantidad: number }[];
  foto?: string;
  cantidad?: number;
  porConsultar?: boolean;
  sistema?: Sistema;
};

export type BloqueResumen = {
  sistema?: Sistema;
  titulo: string;
  elegidas: LineaResumen[];
  incluidos: ItemEquipamiento[];
};

export type ResumenCotizacion = {
  motor: Motor;
  variante: Variante;
  nombreMotor: string;
  caracteristicas: string[];
  uso?: string;
  medidas: LineaResumen[];
  medidasElegidas: number;
  extensiones: LineaResumen[];
  totalExtensiones: number;
  extConsultar: boolean;
  opcionales: LineaResumen[];
  listaIncluidos: string[];
  totalIncluidos: number;
  sinEquipamiento: boolean;
  motorBloque: BloqueResumen;
  sistemas: BloqueResumen[];
};

const POR_CONSULTAR = "Un asesor te ayudará a elegir.";

const NOMBRE_EXTENSIONES = "Extensiones de arnés";

const ALTURAS: Record<Altura, string> = {
  15: "Cola corta 15″",
  20: "Cola larga 20″",
  25: "Cola extra larga 25″",
};

function buscarVariante(tipo: TipoMotor, modelo: string) {
  for (const motor of motoresDe(tipo)) {
    const variante = motor.variantes.find((v) => v.codigo === modelo);
    if (variante) return { motor, variante };
  }
  return undefined;
}

const unir = (partes: (string | undefined)[], separador: string) =>
  partes.filter(Boolean).join(separador);

function lineaDeMedida(
  g: GrupoDeMedidas,
  valor: string | undefined,
): LineaResumen {
  const item = g.opciones.find((o) => claveDe(o) === valor);
  if (valor === CONSULTAR || !item) {
    return {
      clave: `consultar-${g.grupo}`,
      etiqueta: "Medida",
      nombre: g.titulo,
      detalle: POR_CONSULTAR,
      foto: describirItem(g.opciones[0]).foto,
      porConsultar: true,
      sistema: g.opciones[0].sistema,
    };
  }
  const datos = describirItem(item);
  const bateria = esBateria(item) ? detalleIncluido(item) : undefined;
  return {
    clave: claveDe(item),
    sistema: item.sistema,
    etiqueta: "Medida",
    nombre: bateria?.nombre ?? datos.nombre,
    detalle: bateria ? bateria.partes.join(" · ") : etiquetaCompleta(item),
    foto: datos.foto,
    cantidad:
      typeof item.cantidad === "number" && item.cantidad > 1
        ? item.cantidad
        : undefined,
  };
}

// Una sola tarjeta con todas las extensiones elegidas y su cantidad
function lineaDeExtensiones(
  grupo: GrupoDeMedidas,
  cantidades: Record<string, number>,
): LineaResumen[] {
  const lista = [...grupo.opciones]
    .sort((a, b) => tamanoOpcion(a) - tamanoOpcion(b))
    .flatMap((o) => {
      const cantidad = cantidades[claveDe(o)] ?? 0;
      return cantidad > 0 ? [{ texto: etiquetaCompleta(o), cantidad }] : [];
    });
  if (lista.length === 0) return [];
  return [
    {
      clave: "extensiones-arnes",
      sistema: grupo.opciones[0].sistema,
      etiqueta: "Extensión",
      nombre: NOMBRE_EXTENSIONES,
      foto: describirItem(grupo.opciones[0]).foto,
      cantidad: lista.reduce((suma, m) => suma + m.cantidad, 0),
      lista,
    },
  ];
}

function lineaDeOpcional(item: ItemEquipamiento): LineaResumen {
  const datos = describirItem(item);
  const partes = detalleBateria(item)?.split(" - ");
  return {
    clave: claveDe(item),
    sistema: item.sistema,
    etiqueta: "Opcional",
    nombre: unir([datos.nombre, partes?.[0]], " "),
    detalle:
      partes && partes.length > 1 ? partes.slice(1).join(" - ") : undefined,
    foto: datos.foto,
    cantidad: 1,
  };
}

function lineaDeEleccion(
  g: GrupoDeOpciones,
  valor: string | undefined,
): LineaResumen[] {
  if (valor === CONSULTAR) {
    return [
      {
        clave: `consultar-${g.grupo}`,
        etiqueta: "Opcional",
        nombre: g.titulo,
        detalle: POR_CONSULTAR,
        foto: describirItem(g.opciones[0]).foto,
        porConsultar: true,
        sistema: g.opciones[0].sistema,
      },
    ];
  }
  const item = g.opciones.find((o) => claveDe(o) === valor);
  return item ? [lineaDeOpcional(item)] : [];
}

function textoIncluido(item: ItemEquipamiento): string {
  const { nombre, partes } = detalleIncluido(item);
  return [nombre, ...partes].join(" - ");
}

// el unico lugar que lee datos del catalogo, cambiar esto cuando vengan de Supabase(u otro proveedor)
export function resolverCotizacion(sel: Seleccion): ResumenCotizacion | null {
  const encontrado = buscarVariante(sel.tipo, sel.modelo);
  if (!encontrado) return null;
  const { motor, variante } = encontrado;
  // modelo que no se ofrece (no se llega a cotizar)
  if (!seOfrece(motor, variante)) return null;

  const base = {
    motor,
    variante,
    nombreMotor: `Mercury ${motor.linea} ${motor.hp} HP`,
    caracteristicas: [
      variante.control,
      ALTURAS[variante.altura],
      `Elevación ${variante.inclinacion.toLowerCase()}`,
    ],
    uso: nombreDeUso(sel.uso),
  };

  const equipo = equipamientoDe(sel.tipo, sel.modelo);
  // sin lista de equipamiento
  if (!equipo) {
    return {
      ...base,
      medidas: [],
      medidasElegidas: 0,
      extensiones: [],
      totalExtensiones: 0,
      extConsultar: false,
      opcionales: [],
      listaIncluidos: [],
      totalIncluidos: 0,
      sinEquipamiento: true,
      motorBloque: { titulo: "Tu motor", elegidas: [], incluidos: [] },
      sistemas: [],
    };
  }

  const gruposMedida = equipo.ofrece.medidas.filter(
    (g) => g.grupo !== "extension",
  );
  const grupoExtension = equipo.ofrece.medidas.find(
    (g) => g.grupo === "extension",
  );

  const medidas = gruposMedida.map((g) =>
    lineaDeMedida(g, sel.medidas[g.grupo]),
  );

  const extConsultar = Boolean(grupoExtension) && sel.extConsultar;
  let extensiones: LineaResumen[] = [];
  if (grupoExtension && extConsultar) {
    extensiones = [
      {
        clave: "consultar-extension",
        etiqueta: "Extensión",
        nombre: NOMBRE_EXTENSIONES,
        detalle: POR_CONSULTAR,
        foto: describirItem(grupoExtension.opciones[0]).foto,
        porConsultar: true,
        sistema: grupoExtension.opciones[0].sistema,
      },
    ];
  } else if (grupoExtension) {
    extensiones = lineaDeExtensiones(grupoExtension, sel.extensiones);
  }
  const totalExtensiones = extConsultar
    ? 0
    : extensiones.reduce((suma, l) => suma + (l.cantidad ?? 0), 0);

  const opcionales = [
    ...equipo.elegibles.flatMap((g) => lineaDeEleccion(g, sel.medidas[g.grupo])),
    ...equipo.agregar
      .filter((o) => sel.agregados.includes(claveDe(o)))
      .map(lineaDeOpcional),
  ];

  const incluidos = [...equipo.ofrece.incluido, ...equipo.ofrece.obligatorio];

  return {
    ...base,
    medidas,
    medidasElegidas: medidas.filter((m) => !m.porConsultar).length,
    extensiones,
    totalExtensiones,
    extConsultar,
    opcionales,
    listaIncluidos: incluidos.map(textoIncluido),
    totalIncluidos: incluidos.length,
    sinEquipamiento: false,
    ...agruparResumen(equipo.porSistema, [
      ...medidas,
      ...extensiones,
      ...opcionales,
    ]),
  };
}

// reparte lo elegido en «Tu motor» y en cada sistema, junto a lo que ya viene incluido
function agruparResumen(
  porSistema: NonNullable<ReturnType<typeof equipamientoDe>>["porSistema"],
  elegidas: LineaResumen[],
): Pick<ResumenCotizacion, "motorBloque" | "sistemas"> {
  return {
    motorBloque: {
      titulo: "Tu motor",
      elegidas: elegidas.filter((l) => !l.sistema),
      incluidos: porSistema.motor.incluidos,
    },
    sistemas: porSistema.sistemas
      .map((b) => ({
        sistema: b.sistema,
        titulo: b.titulo,
        elegidas: elegidas.filter((l) => l.sistema === b.sistema),
        incluidos: b.incluidos,
      }))
      // un sistema donde no se eligió nada y nada viene incluido no se muestra
      .filter((b) => b.elegidas.length + b.incluidos.length > 0),
  };
}
