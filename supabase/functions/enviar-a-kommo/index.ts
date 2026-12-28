type Seleccion = {
  medidas?: Record<string, string>;
  agregados?: string[];
  extensiones?: Record<string, number>;
  uso?: string;
  extConsultar?: boolean;
};

type Cotizacion = {
  id: string;
  nombre: string;
  apellidos: string | null;
  celular: string;
  tipo_documento: "dni" | "ruc" | "ce";
  documento: string;
  correo: string | null;
  comentario: string | null;
  ciudad_puerto: string | null;
  cotiza_como_empresa: boolean;
  empresa_ruc: string | null;
  empresa_razon_social: string | null;
  empresa_telefono: string | null;
  empresa_direccion: string | null;
  empresa_distrito: string | null;
  empresa_provincia: string | null;
  empresa_departamento: string | null;
  tipo_motor: string;
  modelo: string;
  mensaje: string;
  seleccion: Seleccion | null;
  precios: unknown;
  kommo_estado: "pendiente" | "procesando" | "enviado" | "error";
  kommo_intentos: number;
  kommo_lead_id: number | null;
};

const MAX_INTENTOS = 5;
const ETIQUETA = "web-cotizador";
const ETIQUETA_MEDIDAS = "Medidas por confirmar";
const EMBUDO = "COMERCIAL | MOTORES";
const ETAPA = "";
const MARCA = "Mercury";
const ACTIVIDAD_ECONOMICA = "Pesca artesanal";
const CREAR_TAREA = true;
const PLAZO_TAREA_MINUTOS = 60;
const TIPO_TAREA = 1;
const NOMBRE_DOCUMENTO = {
  dni: "DNI",
  ruc: "RUC",
  ce: "Carné de extranjería",
} as const;

const env = (nombre: string): string => {
  const valor = Deno.env.get(nombre);
  if (!valor) throw new Error(`Falta el secreto ${nombre}`);
  return valor;
};

const mensajeDe = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

// Supabase con la clave secreta, que solo existe en el servidor
function claveSecreta(): string {
  const nuevas = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (nuevas) return JSON.parse(nuevas).default;
  return env("SUPABASE_SERVICE_ROLE_KEY");
}

async function supabase(
  ruta: string,
  opciones: RequestInit = {},
): Promise<Response> {
  const clave = claveSecreta();
  const cabeceras: Record<string, string> = {
    apikey: clave,
    "Content-Type": "application/json",
  };
  if (!clave.startsWith("sb_")) cabeceras.Authorization = `Bearer ${clave}`;
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/${ruta}`, {
    ...opciones,
    headers: { ...cabeceras, ...(opciones.headers as Record<string, string>) },
  });
  if (!r.ok)
    throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r;
}

const leerCotizacion = async (id: string): Promise<Cotizacion | undefined> =>
  (await (await supabase(`cotizaciones?id=eq.${id}&select=*`)).json())[0];

const leerPendientes = async (): Promise<Cotizacion[]> =>
  (
    await supabase(
      `cotizaciones?kommo_estado=neq.enviado&kommo_intentos=lt.${MAX_INTENTOS}&order=creada_en.asc&limit=10&select=*`,
    )
  ).json();

const actualizar = (id: string, cambios: Record<string, unknown>) =>
  supabase(`cotizaciones?id=eq.${id}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(cambios),
  });

const reservar = async (id: string): Promise<boolean> =>
  (await (
    await supabase("rpc/reservar_cotizacion", {
      method: "POST",
      body: JSON.stringify({ p_id: id }),
    })
  ).json()) === true;

// Kommo
class ErrorKommo extends Error {
  estado: number;
  cuerpo: string;
  constructor(estado: number, cuerpo: string, ruta: string) {
    super(`Kommo ${estado} en ${ruta}: ${cuerpo.slice(0, 300)}`);
    this.estado = estado;
    this.cuerpo = cuerpo;
  }
}

async function kommo(
  ruta: string,
  opciones: RequestInit = {},
): Promise<Response> {
  const r = await fetch(
    `https://${env("KOMMO_SUBDOMINIO")}.kommo.com/api/v4${ruta}`,
    {
      ...opciones,
      headers: {
        Authorization: `Bearer ${env("KOMMO_TOKEN")}`,
        "Content-Type": "application/json",
        ...(opciones.headers as Record<string, string>),
      },
    },
  );
  if (!r.ok) throw new ErrorKommo(r.status, await r.text(), ruta);
  return r;
}

const soloDigitos = (t: string) => t.replace(/\D/g, "");

// formato que usa Kommo: +51 999 999 999
const formatoKommo = (celular: string) =>
  `+51 ${celular.replace(/(\d{3})(?=\d)/g, "$1 ")}`;

type ValorSistema = { value: string; enum_code?: string };
type ContactoKommo = {
  id: number;
  nombre: string;
  telefonos: ValorSistema[];
  correos: ValorSistema[];
  empresaId?: number;
  apellido?: string;
  camposLlenos: Set<number>;
  // texto de cada campo personalizado que el contacto ya tiene (para comparar con la cotización)
  valores: Map<number, string[]>;
};

// contacto tal como lo devuelve Kommo
type ContactoCrudo = {
  id: number;
  name?: string;
  first_name?: string;
  last_name?: string;
  custom_fields_values?:
    | { field_id?: number; field_code?: string; values: ValorSistema[] }[]
    | null;
  _embedded?: { companies?: { id: number }[] };
};

async function leerContactos(consulta: string): Promise<ContactoCrudo[]> {
  const r = await kommo(
    `/contacts?query=${encodeURIComponent(consulta)}&with=leads&limit=10`,
  );
  if (r.status === 204) return [];
  return (await r.json())?._embedded?.contacts ?? [];
}

const valoresDeCodigo = (c: ContactoCrudo, codigo: string) =>
  (c.custom_fields_values ?? [])
    .filter((f) => f.field_code === codigo)
    .flatMap((f) => f.values);

function aContacto(c: ContactoCrudo): ContactoKommo {
  return {
    id: c.id,
    nombre:
      c.name?.trim() ||
      [c.first_name, c.last_name].filter(Boolean).join(" ").trim(),
    telefonos: valoresDeCodigo(c, "PHONE"),
    correos: valoresDeCodigo(c, "EMAIL"),
    empresaId: c._embedded?.companies?.[0]?.id,
    apellido: c.last_name?.trim() || undefined,
    camposLlenos: new Set(
      (c.custom_fields_values ?? [])
        .filter(
          (f) =>
            f.field_id !== undefined &&
            f.values.some((v) => String(v.value ?? "").trim() !== ""),
        )
        .map((f) => f.field_id as number),
    ),
    valores: new Map(
      (c.custom_fields_values ?? [])
        .filter((f) => f.field_id !== undefined)
        .map((f) => [
          f.field_id as number,
          f.values.map((v) => String(v.value ?? "").trim()).filter(Boolean),
        ]),
    ),
  };
}

// busca el contacto por celular (primero solo dígitos, luego con el formato de Kommo)
async function buscarContacto(
  celular: string,
): Promise<ContactoKommo | undefined> {
  for (const consulta of [celular, formatoKommo(celular)]) {
    const coincide = (await leerContactos(consulta)).find((c) =>
      valoresDeCodigo(c, "PHONE").some((v) =>
        soloDigitos(v.value).endsWith(celular),
      ),
    );
    if (coincide) return aContacto(coincide);
  }
  return undefined;
}

type Destino = { pipeline_id: number; status_id: number };

async function destino(): Promise<Destino> {
  const datos = await (await kommo("/leads/pipelines")).json();
  const embudos: {
    id: number;
    name: string;
    _embedded: {
      statuses: { id: number; name: string; sort: number; type: number }[];
    };
  }[] = datos?._embedded?.pipelines ?? [];
  const embudo = embudos.find((e) => e.name.trim() === EMBUDO);
  if (!embudo) throw new Error(`No existe el embudo "${EMBUDO}" en Kommo`);
  // type 0 = etapa normal (type 1 = Leads entrantes)
  // 142 = ganado, 143 = perdido
  const etapas = embudo._embedded.statuses.filter(
    (s) => s.type === 0 && s.id !== 142 && s.id !== 143,
  );
  const etapa = ETAPA
    ? etapas.find((s) => s.name.trim() === ETAPA)
    : [...etapas].sort((a, b) => a.sort - b.sort)[0];
  if (!etapa)
    throw new Error(`No existe la etapa "${ETAPA}" en el embudo "${EMBUDO}"`);
  return { pipeline_id: embudo.id, status_id: etapa.id };
}

// Campos personalizados de Kommo
type OpcionKommo = { id: number; value: string };
type CampoKommo = {
  id: number;
  name: string;
  type: string;
  enums?: OpcionKommo[] | null;
};
type Definiciones = {
  leads: CampoKommo[];
  contactos: CampoKommo[];
  // undefined si no se pudieron leer (la empresa se crea igual, sin esos campos)
  empresas: CampoKommo[] | undefined;
};
type Valor = string | number | boolean | Date;
type Especificacion = {
  etiqueta: string;
  nombres: string[];
  valor: Valor | null | undefined;
  opciones?: string[];
  // si el contacto o la empresa ya tienen ese campo lleno, no se pisa
  soloSiVacio?: boolean;
  // si no hay valor, se borra lo que tenga el campo
  vaciar?: boolean;
};
type Entrada = {
  etiqueta: string;
  soloSiVacio?: boolean;
  // con values en null, Kommo vacía el campo
  dato: { field_id: number; values: Record<string, unknown>[] | null };
};

const datos = (entradas: Entrada[]) => entradas.map((e) => e.dato);

const normalizar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

async function leerCampos(
  entidad: "leads" | "contacts" | "companies",
): Promise<CampoKommo[]> {
  const todos: CampoKommo[] = [];
  for (let pagina = 1; pagina <= 5; pagina++) {
    const r = await kommo(`/${entidad}/custom_fields?limit=250&page=${pagina}`);
    if (r.status === 204) break;
    const lote: CampoKommo[] = (await r.json())?._embedded?.custom_fields ?? [];
    todos.push(...lote);
    if (lote.length < 250) break;
  }
  return todos;
}

async function cargarDefiniciones(): Promise<Definiciones> {
  const [leads, contactos, empresas] = await Promise.all([
    leerCampos("leads"),
    leerCampos("contacts"),
    leerCampos("companies").catch(() => undefined),
  ]);
  return { leads, contactos, empresas };
}

function buscarCampo(
  campos: CampoKommo[],
  nombres: string[],
): CampoKommo | undefined {
  const utiles = campos.filter((c) => !normalizar(c.name).includes("legado"));
  const buscados = nombres.map(normalizar);
  for (const b of buscados) {
    const exacto = utiles.find((c) => normalizar(c.name) === b);
    if (exacto) return exacto;
  }
  for (const b of buscados) {
    const coinciden = utiles.filter((c) => normalizar(c.name).includes(b));
    const elegido =
      coinciden.find((c) =>
        normalizar(c.name).includes("objetivo principal"),
      ) ??
      coinciden.find((c) => normalizar(c.name).includes("objetivo")) ??
      coinciden[0];
    if (elegido) return elegido;
  }
  return undefined;
}

function buscarOpcion(campo: CampoKommo, textos: string[]): number | undefined {
  const enums = campo.enums ?? [];
  for (const texto of textos.map(normalizar)) {
    const exacta = enums.find((e) => normalizar(e.value) === texto);
    if (exacta) return exacta.id;
  }
  for (const texto of textos.map(normalizar)) {
    if (texto.length < 3) continue;
    const parecida = enums.find((e) => normalizar(e.value).includes(texto));
    if (parecida) return parecida.id;
  }
  return undefined;
}

// arma el valor según el tipo de campo; devuelve texto si no se pudo (será un aviso)
function entradaDe(campo: CampoKommo, esp: Especificacion): Entrada | string {
  const valor = esp.valor as Valor;
  const entrada = (values: Record<string, unknown>[]): Entrada => ({
    etiqueta: esp.etiqueta,
    soloSiVacio: esp.soloSiVacio,
    dato: { field_id: campo.id, values },
  });
  switch (campo.type) {
    case "select":
    case "radiobutton":
    case "multiselect": {
      const enumId = buscarOpcion(campo, esp.opciones ?? [String(valor)]);
      return enumId
        ? entrada([{ enum_id: enumId }])
        : "no existe esa opción en la lista";
    }
    case "numeric": {
      const n = Number(valor);
      return Number.isFinite(n) ? entrada([{ value: n }]) : "valor no numérico";
    }
    case "multitext":
      // teléfono o correo de la empresa: Kommo pide el tipo (WORK = oficina)
      return entrada([
        { value: String(valor).slice(0, 250), enum_code: "WORK" },
      ]);
    case "checkbox":
      return entrada([{ value: Boolean(valor) }]);
    case "date":
    case "date_time": {
      const f = valor instanceof Date ? valor : new Date(String(valor));
      return Number.isNaN(f.getTime())
        ? "fecha no válida"
        : entrada([{ value: Math.floor(f.getTime() / 1000) }]);
    }
    default: {
      // texto, párrafo, url…
      const texto =
        valor instanceof Date
          ? valor.toISOString().slice(0, 10)
          : String(valor);
      return entrada([
        { value: texto.slice(0, campo.type === "text" ? 250 : 2000) },
      ]);
    }
  }
}

// los campos sin valor se saltan, salvo los que piden vaciarse (un accesorio que se quitó)
function construirCampos(
  campos: CampoKommo[] | undefined,
  especificaciones: Especificacion[],
): { valores: Entrada[]; faltan: string[] } {
  const valores: Entrada[] = [];
  const faltan: string[] = [];
  for (const esp of especificaciones) {
    const vacio =
      esp.valor === null || esp.valor === undefined || esp.valor === "";
    if (vacio && !esp.vaciar) continue;
    const campo = campos ? buscarCampo(campos, esp.nombres) : undefined;
    if (!campo) {
      faltan.push(`${esp.etiqueta} (no se encontró el campo)`);
      continue;
    }
    if (vacio) {
      valores.push({
        etiqueta: esp.etiqueta,
        dato: { field_id: campo.id, values: null },
      });
      continue;
    }
    const resultado = entradaDe(campo, esp);
    if (typeof resultado === "string")
      faltan.push(`${esp.etiqueta} (${resultado})`);
    else valores.push(resultado);
  }
  return { valores, faltan };
}

// 115EXLPT → 115 HP, cola XL = 25", L = 20", sin L = 15"; con H = mando popero
function datosDelModelo(modelo: string) {
  const m = modelo.toUpperCase().match(/^(\d+)([A-Z]*)$/);
  const hp = m ? Number(m[1]) : undefined;
  const letras = m?.[2] ?? "";
  const cola = letras.includes("XL") ? 25 : letras.includes("L") ? 20 : 15;
  const control = letras.includes("H") ? "Mando popero" : "Control remoto";
  return { hp, cola, control };
}

function camposDelContacto(c: Cotizacion): Especificacion[] {
  const tipo = c.tipo_documento;
  return [
    {
      etiqueta: "Tipo de documento",
      nombres: ["tipo de documento"],
      valor: NOMBRE_DOCUMENTO[tipo],
      opciones:
        tipo === "ce"
          ? ["Carné de extranjería"]
          : tipo === "dni"
            ? ["DNI"]
            : ["Otro"],
      // si el contacto ya tiene documento, no se cambia (se avisa si es distinto)
      soloSiVacio: true,
    },
    {
      etiqueta: "Número de documento",
      nombres: ["numero de documento", "numero documento"],
      valor: c.documento,
      soloSiVacio: true,
    },
    {
      etiqueta: "Términos y condiciones",
      nombres: ["terminos y condiciones", "terminos"],
      valor: true,
      opciones: ["Sí", "Si", "Acepta", "Aceptado", "Acepto"],
    },
    {
      // el RUC de la empresa también queda en el contacto
      etiqueta: "RUC",
      nombres: ["ruc"],
      valor: c.cotiza_como_empresa ? c.empresa_ruc : null,
      soloSiVacio: true,
    },
    {
      // texto libre: aquí va lo que el cliente escribió en "Ciudad o puerto"
      etiqueta: "Ubicación",
      nombres: ["ubicacion"],
      valor: c.ciudad_puerto,
      soloSiVacio: true,
    },
  ];
}

const ubicacionEmpresa = (c: Cotizacion) =>
  [c.empresa_distrito, c.empresa_provincia, c.empresa_departamento]
    .filter(Boolean)
    .join(", ");

// campos de la empresa en Kommo (si ya existía, solo se llenan los que estén vacíos)
function camposDeEmpresa(c: Cotizacion): Especificacion[] {
  return [
    {
      etiqueta: "RUC de la empresa",
      nombres: ["ruc"],
      valor: c.empresa_ruc,
      soloSiVacio: true,
    },
    {
      etiqueta: "Teléfono de la empresa",
      nombres: ["telefono oficina", "telefono"],
      valor: c.empresa_telefono ? formatoKommo(c.empresa_telefono) : null,
      soloSiVacio: true,
    },
    {
      etiqueta: "Dirección de la empresa",
      nombres: ["direccion"],
      valor: [c.empresa_direccion, ubicacionEmpresa(c)]
        .filter(Boolean)
        .join(", "),
      soloSiVacio: true,
    },
  ];
}

// Equipamiento del modelo: se lee del catálogo en Supabase
type Categoria = "incluido" | "obligatorio" | "medida" | "opcional";
type ItemCatalogo = {
  clave: string;
  categoria: Categoria;
  familia: string;
  pies: number | null;
  material: string | null;
  variante: string | null;
  marca: string | null;
  erp_id: string | null;
};
type Equipo = {
  // lo incluido y obligatorio del modelo + lo que el cliente eligió o agregó
  items: ItemCatalogo[];
  extensiones: { cantidad: number; pies: number }[];
};

const claveDe = (descripcion: string) =>
  descripcion
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

async function leerEquipamiento(
  c: Cotizacion,
): Promise<ItemCatalogo[] | undefined> {
  const consulta =
    "select=codigo,motores!inner(tipo),modelo_accesorios(categoria,accesorios(erp_id,descripcion,familia,pies,material,variante,marca))" +
    `&codigo=eq.${encodeURIComponent(c.modelo)}` +
    `&motores.tipo=eq.${encodeURIComponent(c.tipo_motor)}`;
  const filas: {
    modelo_accesorios: {
      categoria: Categoria;
      accesorios: Omit<ItemCatalogo, "clave" | "categoria"> & {
        descripcion: string;
      };
    }[];
  }[] = await (await supabase(`modelos?${consulta}`)).json();
  if (!filas.length) return undefined;
  return filas[0].modelo_accesorios.map(({ categoria, accesorios: a }) => ({
    clave: claveDe(a.descripcion),
    categoria,
    familia: a.familia,
    pies: a.pies === null ? null : Number(a.pies),
    material: a.material,
    variante: a.variante,
    marca: a.marca,
    erp_id: a.erp_id,
  }));
}

function equipoCotizado(
  todos: ItemCatalogo[],
  s: Seleccion | null,
  avisos: string[],
): Equipo {
  const elegidas = [
    ...Object.values(s?.medidas ?? {}).filter(
      (v) => v !== "sin" && v !== "consultar",
    ),
    ...(s?.agregados ?? []),
  ];
  const conocidas = new Set(todos.map((i) => i.clave));
  const desconocidas = [
    ...elegidas,
    ...Object.keys(s?.extensiones ?? {}),
  ].filter((clave) => !conocidas.has(clave));
  if (desconocidas.length)
    avisos.push(
      `Equipamiento: no está en el catálogo del modelo (no se llenó su campo): ${desconocidas.join(", ")}`,
    );
  const elegidasSet = new Set(elegidas);
  const items = todos.filter(
    (i) =>
      i.categoria === "incluido" ||
      i.categoria === "obligatorio" ||
      elegidasSet.has(i.clave),
  );
  const extensiones = Object.entries(s?.extensiones ?? {})
    .flatMap(([clave, cantidad]) => {
      const i = todos.find(
        (x) => x.clave === clave && x.familia === "extension",
      );
      return i?.pies && cantidad > 0 ? [{ cantidad, pies: i.pies }] : [];
    })
    .sort((a, b) => b.pies - a.pies);
  return { items, extensiones };
}

// si no se puede leer el catálogo, no se llena ningún campo de equipamiento
async function prepararEquipo(
  c: Cotizacion,
  avisos: string[],
): Promise<Equipo | undefined> {
  try {
    const todos = await leerEquipamiento(c);
    if (!todos) {
      avisos.push(
        `Equipamiento: el modelo ${c.tipo_motor} ${c.modelo} no está en el catálogo (no se llenaron sus campos)`,
      );
      return undefined;
    }
    return equipoCotizado(todos, c.seleccion, avisos);
  } catch (error) {
    avisos.push(
      `Equipamiento: no se pudo leer el catálogo (${mensajeDe(error).slice(0, 200)})`,
    );
    return undefined;
  }
}

const BATERIA_KOMMO: Record<string, string> = {
  "105A / 17 placas / 570 CCA": "17PLACAS-570CCA-105A",
  "70A / 13 placas / 600 CCA": "13PLACAS-600CCA-70A",
};
const MATERIAL_HELICE: Record<string, string> = {
  aluminio: "Aluminio",
  "acero-inox": "Acero inoxidable",
};

// los campos con "(pies)" llevan solo el número; la extensión, "1 × 20" o "2 × 25 + 1 × 6"
function camposDeEquipamiento(e: Equipo): Especificacion[] {
  const de = (familia: string) => e.items.find((i) => i.familia === familia);
  const marca = (familia: string) => (de(familia) ? true : null);
  const helice = de("helice");
  const bateria = de("bateria");
  const cableAcel = de("cable-aceleracion");
  const cableBat = de("cable-bateria");
  const filtros = e.items.filter((i) => i.familia === "filtro");
  const separador = filtros.find((i) => i.variante);
  const filtroMotor = filtros.some((i) => !i.variante);
  const chapa = de("chapa")?.pies;
  const extension = e.extensiones.reduce((t, x) => t + x.cantidad * x.pies, 0);
  const campo = (
    etiqueta: string,
    nombres: string[],
    valor: Valor | null | undefined,
    opciones?: string[],
  ): Especificacion => ({ etiqueta, nombres, valor, opciones });
  return [
    campo(
      "Longitud total de arnés (pies)",
      ["longitud total de arnes pies", "longitud total de arnes"],
      chapa ? chapa + extension : null,
    ),
    campo(
      "Extensión de arnés (pies)",
      ["extension de arnes pies", "extension de arnes"],
      e.extensiones.map((x) => `${x.cantidad} × ${x.pies}`).join(" + "),
    ),
    campo(
      "Longitud arnés eléctrico (pies)",
      ["longitud arnes electrico pies", "longitud arnes electrico"],
      chapa,
    ),
    campo(
      "Longitud cables aceleración/cambios (pies) (marca)",
      [
        "longitud cables aceleracion cambios pies marca",
        "longitud cables aceleracion cambios marca",
      ],
      [cableAcel?.pies, cableAcel?.marca].filter(Boolean).join(" - "),
    ),
    campo(
      "Calibre del cable batería",
      ["calibre del cable bateria", "calibre cable bateria"],
      cableBat?.variante,
    ),
    campo(
      "Longitud del cable batería (pies)",
      [
        "longitud del cable bateria pies",
        "longitud del cable bateria",
        "longitud cable bateria",
      ],
      cableBat?.pies,
    ),
    campo("Medida de hélice", ["medida de helice"], helice?.variante),
    campo(
      "Material de la hélice",
      ["material de la helice"],
      helice?.material ? MATERIAL_HELICE[helice.material] : null,
    ),
    campo(
      "Batería Bosch",
      ["bateria bosch"],
      bateria?.variante,
      bateria?.variante
        ? [BATERIA_KOMMO[bateria.variante] ?? bateria.variante]
        : undefined,
    ),
    campo(
      "Protector de terminal de batería",
      ["protector de terminal de bateria"],
      marca("protector-terminal"),
    ),
    campo(
      "Interruptor de batería",
      ["interruptor de bateria"],
      marca("interruptor-bateria"),
    ),
    campo(
      "Set de bornes de batería",
      ["set de bornes de bateria"],
      marca("bornes"),
    ),
    campo("Tacómetro", ["tacometro"], de("tacometro")?.variante),
    campo(
      "Caja de empalmes de 5 entradas",
      ["caja de empalmes de 5 entradas", "caja de empalmes"],
      marca("caja-empalmes"),
    ),
    campo(
      "Sensor de presión de agua",
      ["sensor de presion de agua"],
      marca("sensor-presion"),
    ),
    campo(
      "Longitud manguera de combustible (pies)",
      [
        "longitud manguera de combustible pies",
        "longitud manguera de combustible",
      ],
      de("manguera-combustible")?.pies,
    ),
    campo(
      "Filtro separador de agua",
      ["filtro separador de agua"],
      separador?.variante,
    ),
    campo(
      "Filtro de combustible",
      ["filtro de combustible"],
      filtroMotor ? true : null,
    ),
    campo(
      "Medida de manguera corrugada",
      ["medida de manguera corrugada"],
      marca("manguera-corrugada"),
    ),
    campo(
      "Mazo Clean Power con DTS",
      ["mazo clean power con dts"],
      marca("mazo"),
    ),
  ];
}

type EstadoLinea =
  | "ok"
  | "incluido"
  | "medida_por_confirmar"
  | "a_confirmar"
  | "sin_precio";
type SeccionPrecio =
  | "motor"
  | "propulsion"
  | "control"
  | "electrico"
  | "alimentacion"
  | "otros"
  | "incluido";
type LineaPrecio = {
  seccion: SeccionPrecio;
  erp_id: string | null;
  nombre: string;
  cantidad: number | null;
  precio: number | null;
  importe: number | null;
  estado: EstadoLinea;
};
type PreciosCotizacion = {
  motor: number | null;
  equipamiento: number;
  total: number;
  precios_al: string | null;
  lineas: LineaPrecio[];
};
type OpcionMedida = {
  erp_id: string | null;
  texto: string;
  precio: number | null;
};

const SECCIONES_PRECIO: SeccionPrecio[] = [
  "motor",
  "propulsion",
  "control",
  "electrico",
  "alimentacion",
  "otros",
  "incluido",
];
const ESTADOS_LINEA: EstadoLinea[] = [
  "ok",
  "incluido",
  "medida_por_confirmar",
  "a_confirmar",
  "sin_precio",
];
const SISTEMAS: [SeccionPrecio, string][] = [
  ["propulsion", "SISTEMA DE PROPULSIÓN"],
  ["control", "SISTEMA DE CONTROL"],
  ["electrico", "SISTEMA ELÉCTRICO"],
  ["alimentacion", "SISTEMA DE ALIMENTACIÓN"],
  ["otros", "OTROS ACCESORIOS"],
];

const textoDe = (v: unknown) => (typeof v === "string" ? v : null);
const numeroDe = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

// si algo no cuadra devuelve undefined y la nota sale como antes (con el mensaje de WhatsApp)
function leerPrecios(valor: unknown): PreciosCotizacion | undefined {
  if (typeof valor !== "object" || valor === null) return undefined;
  const p = valor as Record<string, unknown>;
  if ("error" in p || !Array.isArray(p.lineas)) return undefined;
  const total = numeroDe(p.total);
  if (total === null) return undefined;
  const lineas: LineaPrecio[] = [];
  for (const crudo of p.lineas) {
    if (typeof crudo !== "object" || crudo === null) return undefined;
    const l = crudo as Record<string, unknown>;
    const seccion = SECCIONES_PRECIO.find((x) => x === l.seccion);
    const estado = ESTADOS_LINEA.find((x) => x === l.estado);
    const nombre = textoDe(l.nombre);
    if (!seccion || !estado || !nombre) return undefined;
    lineas.push({
      seccion,
      estado,
      nombre,
      erp_id: textoDe(l.erp_id),
      cantidad: numeroDe(l.cantidad),
      precio: numeroDe(l.precio),
      importe: numeroDe(l.importe),
    });
  }
  return {
    motor: numeroDe(p.motor),
    equipamiento: numeroDe(p.equipamiento) ?? 0,
    total,
    precios_al: textoDe(p.precios_al),
    lineas,
  };
}

const porConfirmarLinea = (l: LineaPrecio) =>
  l.estado === "a_confirmar" || l.estado === "medida_por_confirmar";
// lo que no se pudo sumar
const sinSumarLinea = (l: LineaPrecio) =>
  l.estado === "a_confirmar" || l.estado === "sin_precio";

// "Arnés de control (medida por confirmar)" -> "Arnés de control"
// "Batería Bosch (por confirmar)" -> "Batería Bosch"
const quitarAviso = (nombre: string) =>
  nombre.replace(/\s*\((medida|largo y cantidad) por confirmar\)$/, "");

const dinero = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const monto = (n: number) => dinero.format(n);

// el aviso de "precios de prueba" sigue el mismo ajuste que el PDF del cliente
async function preciosDePrueba(avisos: string[]): Promise<boolean> {
  try {
    const filas: { clave: string; valor: unknown }[] = await (
      await supabase(
        "ajustes?clave=in.(precios_visibles,precios_de_prueba)&select=clave,valor",
      )
    ).json();
    const de = (clave: string) => filas.find((f) => f.clave === clave)?.valor;
    return de("precios_visibles") !== true || de("precios_de_prueba") === true;
  } catch (error) {
    avisos.push(
      `Precios: no se pudo leer si son de prueba (${mensajeDe(error).slice(0, 150)})`,
    );
    return false;
  }
}

// Para cada "No estoy seguro": las opciones del catálogo con su código y su precio
// La clave es el nombre de la línea sin el aviso ("Arnés de control")
async function leerOpciones(
  c: Cotizacion,
  avisos: string[],
): Promise<Map<string, OpcionMedida[]>> {
  const resultado = new Map<string, OpcionMedida[]>();
  const grupos = [
    ...Object.entries(c.seleccion?.medidas ?? {})
      .filter(([, valor]) => valor === "consultar")
      .map(([grupo]) => grupo),
    ...(c.seleccion?.extConsultar ? ["extension"] : []),
  ];
  if (!grupos.length) return resultado;
  try {
    const consulta =
      "select=codigo,motores!inner(tipo),modelo_accesorios(grupo,orden,categoria,accesorios(id,erp_id,nombre,descripcion,marca,variante,pies))" +
      `&codigo=eq.${encodeURIComponent(c.modelo)}` +
      `&motores.tipo=eq.${encodeURIComponent(c.tipo_motor)}`;
    type Fila = {
      grupo: string | null;
      orden: number;
      categoria: Categoria;
      accesorios: {
        id: number;
        erp_id: string | null;
        nombre: string | null;
        descripcion: string;
        marca: string | null;
        variante: string | null;
        pies: number | string | null;
      };
    };
    const modelos: { modelo_accesorios: Fila[] }[] = await (
      await supabase(`modelos?${consulta}`)
    ).json();
    const filas = (modelos[0]?.modelo_accesorios ?? [])
      .filter(
        (f) =>
          (f.categoria === "medida" || f.categoria === "opcional") &&
          f.grupo &&
          grupos.includes(f.grupo),
      )
      .sort((a, b) => a.orden - b.orden);
    if (!filas.length) return resultado;
    const ids = filas.map((f) => f.accesorios.id).join(",");
    const precios: { accesorio_id: number; precio: number | string }[] = await (
      await supabase(
        `precios?accesorio_id=in.(${ids})&select=accesorio_id,precio`,
      )
    ).json();
    const precioDe = (id: number) => {
      const p = precios.find((x) => x.accesorio_id === id)?.precio;
      return p === undefined ? null : Number(p);
    };
    const porGrupo = new Map<string, Fila[]>();
    for (const f of filas)
      porGrupo.set(f.grupo as string, [
        ...(porGrupo.get(f.grupo as string) ?? []),
        f,
      ]);
    for (const lista of porGrupo.values()) {
      const primero = lista[0].accesorios;
      const titulo = primero.nombre ?? primero.descripcion;
      resultado.set(
        titulo,
        lista.map(({ accesorios: a }) => ({
          erp_id: a.erp_id,
          texto:
            [
              a.marca,
              a.variante,
              a.pies === null ? null : `${Number(a.pies)} pies`,
            ]
              .filter(Boolean)
              .join(" ") ||
            (a.nombre ?? a.descripcion),
          precio: precioDe(a.id),
        })),
      );
    }
  } catch (error) {
    avisos.push(
      `Opciones por confirmar: no se pudieron leer (${mensajeDe(error).slice(0, 150)})`,
    );
  }
  return resultado;
}

type DatosNota = {
  precios: PreciosCotizacion;
  prueba: boolean;
  opciones: Map<string, OpcionMedida[]>;
};

function camposDelLead(
  c: Cotizacion,
  actividad: string,
  equipo?: Equipo,
  valorCotizacion?: number,
): Especificacion[] {
  const { hp, cola, control } = datosDelModelo(c.modelo);
  const dosTiempos = c.tipo_motor.startsWith("2");
  const ciclo = dosTiempos ? "2 tiempos" : "4 tiempos";
  return [
    {
      etiqueta: "Fuente / Origen",
      nombres: ["fuente origen del lead", "fuente"],
      valor: "Web",
      opciones: ["Web"],
    },
    {
      etiqueta: "Medio de contacto",
      nombres: ["medio de contacto"],
      valor: "WhatsApp",
      opciones: ["WhatsApp"],
    },
    {
      etiqueta: "Modelo de motor",
      nombres: ["modelo de motor"],
      valor: c.modelo,
    },
    {
      etiqueta: "Actividad económica asociada",
      nombres: ["actividad economica asociada"],
      valor: actividad,
      opciones: [actividad],
    },
    {
      etiqueta: "Marca",
      nombres: ["marca objetivo principal", "marca objetivo"],
      valor: MARCA,
    },
    {
      etiqueta: "Ciclo",
      nombres: ["ciclo objetivo principal", "ciclo objetivo"],
      valor: ciclo,
      opciones: [ciclo],
    },
    {
      etiqueta: "Sistema de control",
      nombres: [
        "sistema de control objetivo principal",
        "sistema de control objetivo",
      ],
      valor: control,
      // pesca artesanal: popero o remoto mecánico
      opciones: control === "Mando popero" ? ["Popero"] : ["Remoto mecánico"],
    },
    {
      // popero: se deja vacío
      etiqueta: "Configuración del control",
      nombres: [
        "configuracion del control objetivo principal",
        "configuracion del control objetivo",
      ],
      valor: control === "Mando popero" ? null : "Consola simple",
      opciones: ["Consola simple"],
    },
    {
      etiqueta: "Potencia (HP)",
      nombres: [
        "potencia objetivo principal hp",
        "potencia objetivo principal",
        "potencia objetivo",
      ],
      valor: hp,
    },
    {
      etiqueta: "Longitud de transmisión (pulg)",
      nombres: ["longitud transmision oem objetivo", "longitud transmision"],
      valor: cola,
    },
    {
      etiqueta: "Fecha de última cotización",
      nombres: ["fecha de ultima cotizacion"],
      valor: new Date(),
    },
    {
      etiqueta: "Comentario del cliente",
      nombres: ["comentario del cliente"],
      valor: c.comentario,
    },
    {
      etiqueta: "Ciudad / Puerto",
      nombres: ["ciudad puerto"],
      valor: c.ciudad_puerto,
    },
    {
      etiqueta: "Valor de cotización (S/)",
      nombres: ["valor de cotizacion s", "valor de cotizacion"],
      valor: valorCotizacion,
    },
    ...(equipo ? camposDeEquipamiento(equipo) : []),
  ];
}

// código, nombre, nota y tarea
const codigoDe = (id: string) => `GR-${id.slice(0, 6).toUpperCase()}`;

const nombreCompleto = (c: Cotizacion) =>
  [c.nombre, c.apellidos].filter(Boolean).join(" ");

const nombreLead = (c: Cotizacion) =>
  `${nombreCompleto(c).toUpperCase()} - ${c.modelo}${
    c.ciudad_puerto ? ` - ${c.ciudad_puerto.toUpperCase()}` : ""
  } · ${codigoDe(c.id)}`;

const venceEn = (minutos: number) =>
  Math.floor(Date.now() / 1000) + minutos * 60;

const lineaAvisos = (avisos: string[]) =>
  avisos.length
    ? `\nAvisos de la integración (campos sin rellenar o datos distintos):\n- ${avisos.join("\n- ")}`
    : null;

const titulo = (t: string) => `━━━━━━ ${t} ━━━━━━`;
const conCodigo = (erp: string | null) => (erp ? `${erp} -` : "-");
const cantidadDe = (l: LineaPrecio) =>
  l.cantidad && l.cantidad > 1 ? ` (x${l.cantidad})` : "";

function opcionesDe(l: LineaPrecio, d: DatosNota): string | null {
  const lista = d.opciones.get(quitarAviso(l.nombre));
  if (!lista?.length) return null;
  return `     Opciones: ${lista
    .map(
      (o) =>
        `${o.erp_id ? `${o.erp_id} - ` : ""}${o.texto}${o.precio === null ? "" : ` - ${monto(o.precio)}`}`,
    )
    .join(" | ")}`;
}

function lineaDeSistema(l: LineaPrecio, d: DatosNota): (string | null)[] {
  const base = quitarAviso(l.nombre);
  const extension = l.nombre.includes("largo y cantidad");
  switch (l.estado) {
    case "a_confirmar":
      return [
        `⚠️ - ${base} - A CONFIRMAR${extension ? " largo y cantidad" : ""} (no sumado)`,
        opcionesDe(l, d),
      ];
    case "medida_por_confirmar":
      return [
        `🟡 - ${base} - MEDIDA POR CONFIRMAR - ${l.cantidad ?? 1} x ${monto(l.precio ?? 0)} = ${monto(l.importe ?? 0)} (sumada)`,
        opcionesDe(l, d),
      ];
    case "sin_precio":
      return [
        `⚠️ ${conCodigo(l.erp_id)} ${l.nombre} - SIN PRECIO CARGADO (no sumado)`,
      ];
    default:
      return [
        `${conCodigo(l.erp_id)} ${l.nombre} - ${l.cantidad ?? 1} x ${monto(l.precio ?? 0)} = ${monto(l.importe ?? 0)}`,
      ];
  }
}

function fechaLima(iso: string): string {
  const f = new Date(iso);
  if (Number.isNaN(f.getTime())) return "";
  return new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Lima",
  }).format(f);
}

// Nota con precios: cliente, motor, incluido, un bloque por sistema y totales
function notaConPrecios(c: Cotizacion, avisos: string[], d: DatosNota): string {
  const { precios } = d;
  const { hp, cola, control } = datosDelModelo(c.modelo);
  const motor = precios.lineas.find((l) => l.seccion === "motor");
  const faltan = precios.lineas.filter(
    (l) => l.seccion !== "incluido" && porConfirmarLinea(l),
  );
  const nombres = (ls: LineaPrecio[]) =>
    ls.map((l) => quitarAviso(l.nombre).toLowerCase());
  const sinSumar = precios.lineas.filter(sinSumarLinea);
  const medidasSumadas = precios.lineas.filter(
    (l) => l.estado === "medida_por_confirmar",
  );

  const partes: (string | null)[] = [
    `Cotización web ${codigoDe(c.id)}`,
    d.prueba ? "🧪 PRECIOS DE PRUEBA (no son reales)" : null,
    faltan.length
      ? `⚠️ POR CONFIRMAR CON EL CLIENTE: ${nombres(faltan).join(", ")}`
      : null,
    "",
    titulo("CLIENTE"),
    `Nombre: ${nombreCompleto(c)}`,
    `${NOMBRE_DOCUMENTO[c.tipo_documento]}: ${c.documento}`,
    `Celular: ${c.celular}`,
    c.correo ? `Correo: ${c.correo}` : null,
    c.ciudad_puerto ? `Ciudad o puerto: ${c.ciudad_puerto}` : null,
    c.cotiza_como_empresa
      ? `Empresa: ${c.empresa_razon_social} (RUC ${c.empresa_ruc})`
      : null,
    c.comentario ? `Comentario: ${c.comentario}` : null,
    "",
    titulo("MOTOR"),
    motor
      ? `${conCodigo(motor.erp_id)} ${motor.nombre} - ${motor.precio === null ? "SIN PRECIO CARGADO" : `S/ ${monto(motor.precio)}`}`
      : `${c.tipo_motor} ${c.modelo}`,
    `Configuración: ${c.tipo_motor} - ${control} - ${hp} HP - transmisión ${cola} pulg`,
  ];

  const incluidos = precios.lineas.filter((l) => l.seccion === "incluido");
  if (incluidos.length) {
    partes.push("", titulo("INCLUIDO CON EL MOTOR (sin costo)"));
    for (const l of incluidos)
      partes.push(`${conCodigo(l.erp_id)} ${l.nombre}${cantidadDe(l)}`);
  }

  for (const [seccion, nombre] of SISTEMAS) {
    const lineas = precios.lineas.filter((l) => l.seccion === seccion);
    if (!lineas.length) continue;
    partes.push("", titulo(nombre));
    for (const l of lineas) partes.push(...lineaDeSistema(l, d));
    const suma = lineas
      .filter((l) => l.estado === "ok" || l.estado === "medida_por_confirmar")
      .reduce((t, l) => t + (l.importe ?? 0), 0);
    partes.push(
      `${lineas.some(sinSumarLinea) ? "Subtotal sin lo que falta confirmar" : "Subtotal"}: S/ ${monto(suma)}`,
    );
  }

  const al = precios.precios_al ? fechaLima(precios.precios_al) : "";
  partes.push(
    "",
    titulo("TOTALES (soles, con IGV)"),
    al ? `Precios al ${al}` : null,
    `Motor: S/ ${monto(precios.motor ?? 0)}`,
    `Equipamiento: S/ ${monto(precios.equipamiento)}`,
    `${sinSumar.length ? "TOTAL PARCIAL" : "TOTAL"}: S/ ${monto(precios.total)}`,
    sinSumar.length
      ? `No incluye (por confirmar o sin precio): ${nombres(sinSumar).join(", ")}`
      : null,
    medidasSumadas.length
      ? `Incluye con medida por confirmar: ${nombres(medidasSumadas).join(", ")}`
      : null,
    lineaAvisos(avisos),
  );
  return partes.filter((x) => x !== null).join("\n");
}

function textoNota(
  c: Cotizacion,
  avisos: string[],
  precios?: DatosNota,
): string {
  if (precios) return notaConPrecios(c, avisos, precios);
  // sin precios (la base no los calculó): la nota de siempre
  return [
    `Cotización web ${codigoDe(c.id)}`,
    `Motor: ${c.tipo_motor} ${c.modelo}`,
    `Cliente: ${nombreCompleto(c)}`,
    `${NOMBRE_DOCUMENTO[c.tipo_documento]}: ${c.documento}`,
    c.correo ? `Correo: ${c.correo}` : null,
    c.ciudad_puerto ? `Ciudad o puerto: ${c.ciudad_puerto}` : null,
    c.cotiza_como_empresa
      ? `Cotiza a nombre de la empresa: ${c.empresa_razon_social} (RUC ${c.empresa_ruc})`
      : null,
    c.comentario ? `Comentario del cliente: ${c.comentario}` : null,
    "",
    "Mensaje preparado para WhatsApp:",
    c.mensaje,
    lineaAvisos(avisos),
  ]
    .filter((linea) => linea !== null)
    .join("\n");
}

// envío seguro: si Kommo rechaza un campo, se quita solo ese y se reintenta
function camposRechazados(cuerpo: string, principal: "lead" | "contacto") {
  const lead = new Set<number>();
  const contacto = new Set<number>();
  for (const m of cuerpo.matchAll(
    /(_embedded\.contacts\.\d+\.)?custom_fields_values\.(\d+)/g,
  )) {
    const posicion = Number(m[2]);
    if (m[1] || principal === "contacto") contacto.add(posicion);
    else lead.add(posicion);
  }
  return { lead, contacto };
}

async function enviarSeguro<T>(
  lead: Entrada[],
  contacto: Entrada[],
  principal: "lead" | "contacto",
  avisos: string[],
  enviar: (lead: Entrada[], contacto: Entrada[]) => Promise<T>,
): Promise<T> {
  let l = [...lead];
  let co = [...contacto];
  for (let intento = 0; intento < 3; intento++) {
    try {
      return await enviar(l, co);
    } catch (error) {
      if (!(error instanceof ErrorKommo) || error.estado !== 400) throw error;
      console.error("Kommo rechazó campos:", error.cuerpo);
      const r = camposRechazados(error.cuerpo, principal);
      const quitar = [...r.lead]
        .map((i) => l[i])
        .concat([...r.contacto].map((i) => co[i]))
        .filter(Boolean);
      if (quitar.length) {
        avisos.push(
          ...quitar.map((e) => `${e.etiqueta} (Kommo rechazó el valor)`),
        );
        l = l.filter((_, i) => !r.lead.has(i));
        co = co.filter((_, i) => !r.contacto.has(i));
      } else if (l.length || co.length) {
        avisos.push(
          `Kommo rechazó los campos y se envió sin ellos: ${error.cuerpo.slice(0, 200)}`,
        );
        l = [];
        co = [];
      } else {
        throw error;
      }
    }
  }
  return await enviar(l, co);
}

// cada cotización crea su propio lead
async function crearLead(
  c: Cotizacion,
  d: Destino,
  contacto: ContactoKommo | undefined,
  camposLead: Entrada[],
  camposContacto: Entrada[],
  avisos: string[],
  medidasPorConfirmar: boolean,
): Promise<{ leadId: number; contactoId?: number }> {
  return await enviarSeguro(
    camposLead,
    camposContacto,
    "lead",
    avisos,
    async (l, co) => {
      const lead = {
        name: nombreLead(c),
        pipeline_id: d.pipeline_id,
        status_id: d.status_id,
        custom_fields_values: datos(l),
      };
      const etiquetas = [
        { name: ETIQUETA },
        ...(medidasPorConfirmar ? [{ name: ETIQUETA_MEDIDAS }] : []),
      ];
      if (contacto) {
        // el cliente ya existe: el lead se une a su contacto
        const r = await kommo("/leads", {
          method: "POST",
          body: JSON.stringify([
            {
              ...lead,
              _embedded: { tags: etiquetas, contacts: [{ id: contacto.id }] },
            },
          ]),
        });
        return {
          leadId: (await r.json())._embedded.leads[0].id as number,
          contactoId: contacto.id,
        };
      }
      // cliente nuevo: lead y contacto en una sola petición (los campos propios van primero)
      const delContacto: Record<string, unknown>[] = [
        ...datos(co),
        {
          field_code: "PHONE",
          values: [{ value: formatoKommo(c.celular), enum_code: "MOB" }],
        },
      ];
      if (c.correo)
        delContacto.push({
          field_code: "EMAIL",
          values: [{ value: c.correo, enum_code: "WORK" }],
        });
      const r = await kommo("/leads/complex", {
        method: "POST",
        body: JSON.stringify([
          {
            ...lead,
            _embedded: {
              tags: etiquetas,
              contacts: [
                {
                  first_name: c.nombre,
                  ...(c.apellidos ? { last_name: c.apellidos } : {}),
                  custom_fields_values: delContacto,
                },
              ],
            },
          },
        ]),
      });
      const creado = (await r.json())[0];
      return {
        leadId: creado.id as number,
        contactoId: creado.contact_id as number | undefined,
      };
    },
  );
}

// a un contacto que ya existía: documento, términos y el correo si no lo tenía
// palabras de un texto, sin tildes ni mayúsculas
const palabrasDe = (t: string | null | undefined) =>
  normalizar(t ?? "")
    .split(" ")
    .filter(Boolean);

const claveDocumento = (t: string) => t.toUpperCase().replace(/[^A-Z0-9]/g, "");

// Un contacto que ya existe no se pisa: si lo que trae la cotización es distinto,
// se deja un aviso en la nota para que el asesor lo vea.
function avisosDeContacto(
  c: Cotizacion,
  contacto: ContactoKommo,
  campos: CampoKommo[] | undefined,
  avisos: string[],
) {
  // nombre: se compara el primer nombre y el primer apellido (en cualquier orden)
  if (contacto.apellido) {
    const delContacto = new Set(palabrasDe(contacto.nombre));
    const primerNombre = palabrasDe(c.nombre)[0];
    const primerApellido = palabrasDe(c.apellidos)[0];
    const coincide =
      (!primerNombre || delContacto.has(primerNombre)) &&
      (!primerApellido || delContacto.has(primerApellido));
    if (!coincide)
      avisos.push(
        `El celular ya estaba registrado a nombre de «${contacto.nombre}» y la cotización trae «${nombreCompleto(c)}»: no se cambió el nombre del contacto`,
      );
  } else if (c.apellidos) {
    const primerNombre = palabrasDe(c.nombre)[0];
    if (primerNombre && !palabrasDe(contacto.nombre).includes(primerNombre))
      avisos.push(
        `El contacto se llamaba «${contacto.nombre}» (probablemente su nombre de WhatsApp) y se completó con «${nombreCompleto(c)}»`,
      );
  }

  // documento
  const campo = campos
    ? buscarCampo(campos, ["numero de documento", "numero documento"])
    : undefined;
  const actual = campo ? (contacto.valores.get(campo.id) ?? [])[0] : undefined;
  if (actual && claveDocumento(actual) !== claveDocumento(c.documento))
    avisos.push(
      `El contacto ya tenía ${actual} como documento y la cotización trae ${c.documento}: no se cambió`,
    );

  // correo
  if (c.correo && contacto.correos.length) {
    const igual = contacto.correos.some(
      (v) => v.value.trim().toLowerCase() === c.correo!.trim().toLowerCase(),
    );
    if (!igual)
      avisos.push(
        `El contacto ya tenía el correo ${contacto.correos[0].value} y la cotización trae ${c.correo}: no se agregó`,
      );
  }
}

async function completarContacto(
  c: Cotizacion,
  contacto: ContactoKommo,
  campos: Entrada[],
  avisos: string[],
) {
  // el contacto conserva su correo: solo se llena si no tenía ninguno
  const correoNuevo = !!c.correo && contacto.correos.length === 0;
  // si el contacto no tiene apellido (típico nombre de WhatsApp), se pone el de la web
  const nombreNuevo = !contacto.apellido && !!c.apellidos;
  if (!campos.length && !correoNuevo && !nombreNuevo) return;
  try {
    await enviarSeguro([], campos, "contacto", avisos, (_, co) => {
      const cambios: Record<string, unknown>[] = [...datos(co)];
      if (correoNuevo) {
        // Kommo reemplaza la lista: se envían los correos anteriores más el nuevo
        cambios.push({
          field_code: "EMAIL",
          values: [...contacto.correos, { value: c.correo, enum_code: "WORK" }],
        });
      }
      return kommo("/contacts", {
        method: "PATCH",
        body: JSON.stringify([
          {
            id: contacto.id,
            ...(nombreNuevo
              ? { first_name: c.nombre, last_name: c.apellidos }
              : {}),
            custom_fields_values: cambios,
          },
        ]),
      });
    });
  } catch (error) {
    avisos.push(
      `No se pudo actualizar el contacto: ${mensajeDe(error).slice(0, 200)}`,
    );
  }
}

// Empresa: se reutiliza la que ya exista con ese RUC sino, se crea
type EmpresaKommo = {
  id: number;
  name: string;
  valores: { field_id: number; values: { value?: unknown }[] }[];
};

async function buscarEmpresa(ruc: string): Promise<EmpresaKommo | undefined> {
  const r = await kommo(`/companies?query=${encodeURIComponent(ruc)}&limit=10`);
  if (r.status === 204) return undefined;
  const lista: {
    id: number;
    name: string;
    custom_fields_values?: EmpresaKommo["valores"] | null;
  }[] = (await r.json())?._embedded?.companies ?? [];
  // la búsqueda de Kommo es por texto: se confirma que algún campo sea justo ese RUC
  const e = lista.find((x) =>
    (x.custom_fields_values ?? []).some((f) =>
      f.values.some((v) => soloDigitos(String(v.value ?? "")) === ruc),
    ),
  );
  return e
    ? { id: e.id, name: e.name, valores: e.custom_fields_values ?? [] }
    : undefined;
}

const textoDeCampo = (e: EmpresaKommo, campoId: number) =>
  e.valores
    .filter((f) => f.field_id === campoId)
    .flatMap((f) => f.values.map((v) => String(v.value ?? "").trim()))
    .filter(Boolean)
    .join(" / ");

// devuelve el id de la empresa en Kommo (existente o recién creada)
async function prepararEmpresa(
  c: Cotizacion,
  defs: Definiciones | undefined,
  avisos: string[],
): Promise<number | undefined> {
  if (!c.cotiza_como_empresa || !c.empresa_ruc || !c.empresa_razon_social)
    return undefined;
  const ruc = c.empresa_ruc;
  const razon = c.empresa_razon_social.trim().toUpperCase();
  const delaEmpresa = construirCampos(defs?.empresas, camposDeEmpresa(c));
  if (!defs?.empresas)
    avisos.push("Empresa: no se pudieron leer los campos de empresa de Kommo");
  else avisos.push(...delaEmpresa.faltan.map((t) => `Empresa: ${t}`));

  const existente = await buscarEmpresa(ruc);
  if (!existente) {
    const id = await enviarSeguro(
      delaEmpresa.valores,
      [],
      "lead",
      avisos,
      async (l) => {
        const r = await kommo("/companies", {
          method: "POST",
          body: JSON.stringify([
            { name: razon, custom_fields_values: datos(l) },
          ]),
        });
        return (await r.json())._embedded.companies[0].id as number;
      },
    );
    return id;
  }

  // ya existía: solo se llenan los campos vacíos y las diferencias se avisan al asesor
  if (normalizar(existente.name) !== normalizar(razon))
    avisos.push(
      `Empresa: en Kommo se llama "${existente.name}" y en la web "${razon}" (no se cambió)`,
    );
  const nuevos: Entrada[] = [];
  for (const e of delaEmpresa.valores) {
    const actual = textoDeCampo(existente, e.dato.field_id);
    if (!actual) nuevos.push(e);
    else {
      const enviado = String(e.dato.values?.[0]?.value ?? "");
      if (normalizar(actual) !== normalizar(enviado))
        avisos.push(
          `Empresa: ${e.etiqueta} en Kommo "${actual}" y en la web "${enviado}" (no se cambió)`,
        );
    }
  }
  if (nuevos.length)
    await enviarSeguro(nuevos, [], "lead", avisos, (l) =>
      kommo("/companies", {
        method: "PATCH",
        body: JSON.stringify([
          { id: existente.id, custom_fields_values: datos(l) },
        ]),
      }),
    );
  return existente.id;
}

// une la empresa al contacto (si no tenía otra) y al lead nuevo
async function vincularEmpresa(
  c: Cotizacion,
  empresaId: number,
  contacto: { id?: number; empresaId?: number },
  leadId: number,
  avisos: string[],
) {
  const unir = (ruta: string, id: number) =>
    kommo(ruta, {
      method: "PATCH",
      body: JSON.stringify([
        { id, _embedded: { companies: [{ id: empresaId }] } },
      ]),
    });
  try {
    if (contacto.id !== undefined) {
      if (!contacto.empresaId) await unir("/contacts", contacto.id);
      else if (contacto.empresaId !== empresaId)
        avisos.push(
          `Empresa: el contacto ya pertenece a otra empresa de Kommo; no se cambió. En esta cotización: ${c.empresa_razon_social} (RUC ${c.empresa_ruc})`,
        );
    }
    await unir("/leads", leadId);
  } catch (error) {
    avisos.push(
      `Empresa: no se pudo unir a Kommo (${mensajeDe(error).slice(0, 200)})`,
    );
  }
}

async function crearTarea(c: Cotizacion, leadId: number, avisos: string[]) {
  if (!CREAR_TAREA) return;
  try {
    await kommo("/tasks", {
      method: "POST",
      body: JSON.stringify([
        {
          text: `Responder cotización web ${codigoDe(c.id)} (${c.modelo})`,
          complete_till: venceEn(PLAZO_TAREA_MINUTOS),
          entity_id: leadId,
          entity_type: "leads",
          task_type_id: TIPO_TAREA,
        },
      ]),
    });
  } catch (error) {
    avisos.push(`No se pudo crear la tarea: ${mensajeDe(error).slice(0, 200)}`);
  }
}

async function nombreDelRubro(
  c: Cotizacion,
  avisos: string[],
): Promise<string> {
  const slug = c.seleccion?.uso;
  if (!slug) return ACTIVIDAD_ECONOMICA;
  try {
    const filas: { nombre: string }[] = await (
      await supabase(`usos?slug=eq.${encodeURIComponent(slug)}&select=nombre`)
    ).json();
    if (filas[0]?.nombre) return filas[0].nombre;
    avisos.push(
      `Actividad económica: el rubro "${slug}" no existe en la base; se usó "${ACTIVIDAD_ECONOMICA}"`,
    );
  } catch (error) {
    avisos.push(
      `Actividad económica: no se pudo leer el rubro (${mensajeDe(error).slice(0, 200)}); se usó "${ACTIVIDAD_ECONOMICA}"`,
    );
  }
  return ACTIVIDAD_ECONOMICA;
}

async function enviarCotizacion(
  c: Cotizacion,
  defs: Definiciones | undefined,
  avisos: string[],
): Promise<number> {
  const d = await destino();
  const contacto = await buscarContacto(c.celular);

  const delContacto = construirCampos(defs?.contactos, camposDelContacto(c));
  avisos.push(...delContacto.faltan);

  const equipo = await prepararEquipo(c, avisos);
  const actividad = await nombreDelRubro(c, avisos);
  const precios = leerPrecios(c.precios);
  const nota: DatosNota | undefined = precios
    ? {
        precios,
        prueba: await preciosDePrueba(avisos),
        opciones: await leerOpciones(c, avisos),
      }
    : undefined;
  const delLead = construirCampos(
    defs?.leads,
    camposDelLead(
      c,
      actividad,
      equipo,
      precios && precios.total > 0 ? precios.total : undefined,
    ),
  );
  avisos.push(...delLead.faltan);

  const creado = await crearLead(
    c,
    d,
    contacto,
    delLead.valores,
    contacto ? [] : delContacto.valores,
    avisos,
    precios?.lineas.some(porConfirmarLinea) ?? false,
  );
  const leadId = creado.leadId;

  if (c.cotiza_como_empresa) {
    // un fallo con la empresa no impide que el asesor reciba la cotización
    try {
      const empresaId = await prepararEmpresa(c, defs, avisos);
      if (empresaId)
        await vincularEmpresa(
          c,
          empresaId,
          { id: creado.contactoId, empresaId: contacto?.empresaId },
          leadId,
          avisos,
        );
    } catch (error) {
      avisos.push(
        `Empresa: no se pudo preparar (${mensajeDe(error).slice(0, 200)})`,
      );
    }
  }

  if (contacto) avisosDeContacto(c, contacto, defs?.contactos, avisos);
  if (contacto)
    await completarContacto(
      c,
      contacto,
      // lo que el contacto ya tiene (RUC, ubicación) no se pisa
      delContacto.valores.filter(
        (e) => !(e.soloSiVacio && contacto.camposLlenos.has(e.dato.field_id)),
      ),
      avisos,
    );
  await crearTarea(c, leadId, avisos);
  await kommo("/leads/notes", {
    method: "POST",
    body: JSON.stringify([
      {
        entity_id: leadId,
        note_type: "common",
        params: { text: textoNota(c, avisos, nota) },
      },
    ]),
  });
  return leadId;
}

// procesar cada cotización
async function procesar(
  c: Cotizacion,
  definiciones: () => Promise<Definiciones | undefined>,
  avisosBase: string[],
): Promise<string> {
  if (c.kommo_estado === "enviado") return `${c.id}: ya estaba enviada`;
  let turno: boolean;
  try {
    turno = await reservar(c.id);
  } catch (error) {
    // la fila sigue "pendiente" (se reintenta), pero queda escrito el motivo
    const motivo = `No se pudo pedir turno: ${mensajeDe(error)}`;
    console.error(`Cotización ${c.id}:`, motivo);
    await actualizar(c.id, { kommo_error: motivo.slice(0, 500) }).catch(
      () => {},
    );
    return `${c.id}: error (${motivo.slice(0, 300)})`;
  }
  if (!turno)
    return `${c.id}: en espera (otra del mismo celular en proceso, o aún no toca reintentar)`;
  const defs = await definiciones();
  const avisos = [...avisosBase];
  try {
    const leadId = await enviarCotizacion(c, defs, avisos);
    await actualizar(c.id, {
      kommo_estado: "enviado",
      kommo_lead_id: leadId,
      kommo_enviado_en: new Date().toISOString(),
      kommo_intentos: c.kommo_intentos + 1,
      kommo_error: null,
    });
    return `${c.id}: enviada (lead ${leadId})${avisos.length ? ` | avisos: ${avisos.join("; ")}` : ""}`;
  } catch (error) {
    const motivo =
      error instanceof ErrorKommo
        ? `${error.message} | ${error.cuerpo.slice(0, 1000)}`
        : mensajeDe(error);
    console.error(`Cotización ${c.id} con error:`, motivo);
    await actualizar(c.id, {
      kommo_estado: "error",
      kommo_intentos: c.kommo_intentos + 1,
      kommo_error: motivo.slice(0, 500),
    });
    return `${c.id}: error (${motivo.slice(0, 300)})`;
  }
}

// Cambios que el asesor hizo en el panel: medidas confirmadas y cortesías
type LineaCambio = {
  erp_id: string | null;
  nombre: string;
  cantidad: number | null;
  precio: number | null;
  importe: number | null;
};
type CambioPanel = {
  id: number;
  cotizacion_id: string;
  tipo: "medidas" | "cortesia" | "cortesia_quitada";
  hecho_en: string;
  detalle: {
    por?: string | null;
    // medidas
    cambios?: {
      grupo: string;
      familia?: string | null;
      nombre: string;
      antes: string;
      ahora: string;
      lineas?: LineaCambio[];
    }[];
    total_antes?: number;
    total_ahora?: number;
    parcial?: boolean;
    // cortesías
    nombre?: string;
    codigo?: string;
    valor?: number;
  };
};

// qué campos del lead se vuelven a llenar según la medida que cambió
const CAMPOS_DE_MEDIDA: Record<string, string[]> = {
  cable: ["Longitud cables aceleración/cambios (pies) (marca)"],
  llave: ["Longitud arnés eléctrico (pies)", "Longitud total de arnés (pies)"],
  extension: ["Extensión de arnés (pies)", "Longitud total de arnés (pies)"],
  helice: ["Medida de hélice", "Material de la hélice"],
  bateria: ["Batería Bosch"],
};
// y según la familia del accesorio opcional que se agregó o se quitó
const CAMPOS_DE_FAMILIA: Record<string, string[]> = {
  bateria: ["Batería Bosch"],
  "protector-terminal": ["Protector de terminal de batería"],
  "interruptor-bateria": ["Interruptor de batería"],
  bornes: ["Set de bornes de batería"],
  tacometro: ["Tacómetro"],
  "caja-empalmes": ["Caja de empalmes de 5 entradas"],
  "sensor-presion": ["Sensor de presión de agua"],
};

const fechaHoraLima = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Lima",
  }).format(new Date(iso));

const antes = (t: string) => (/^(por|no|sí) /i.test(t) ? t.toLowerCase() : t);

function notaDeCambio(
  c: Cotizacion,
  cambio: CambioPanel,
  avisos: string[],
): string {
  const d = cambio.detalle;
  const quien = `Lo hizo ${d.por ?? "el equipo"} en el panel el ${fechaHoraLima(cambio.hecho_en)}`;
  if (cambio.tipo !== "medidas")
    return [
      `Cotización web ${codigoDe(c.id)}: ${cambio.tipo === "cortesia" ? "CORTESÍA AGREGADA" : "CORTESÍA QUITADA"}`,
      quien,
      "",
      `${d.codigo} - ${d.nombre} - vale S/ ${monto(d.valor ?? 0)}`,
      cambio.tipo === "cortesia"
        ? "El cliente la ve en su PDF como «Sin costo», sin su valor."
        : "Ya no sale en el PDF.",
    ].join("\n");

  const total = (n: number | undefined) => `S/ ${monto(n ?? 0)}`;
  return [
    `Cotización web ${codigoDe(c.id)}: EQUIPAMIENTO ACTUALIZADO`,
    quien,
    ...(d.cambios ?? []).flatMap((k) => [
      "",
      `${k.nombre}: ${k.ahora} (antes: ${antes(k.antes)})`,
      ...(k.lineas ?? [])
        .filter((l) => l.importe !== null)
        .map(
          (l) =>
            `${conCodigo(l.erp_id)} ${l.nombre} - ${l.cantidad ?? 1} x ${monto(l.precio ?? 0)} = ${monto(l.importe ?? 0)}`,
        ),
    ]),
    "",
    `Total anterior: ${total(d.total_antes)}`,
    `${d.parcial ? "TOTAL PARCIAL NUEVO" : "TOTAL NUEVO"}: ${total(d.total_ahora)}`,
    lineaAvisos(avisos),
  ]
    .filter((x) => x !== null)
    .join("\n");
}

// el valor de la cotización, los campos de lo que cambió y la etiqueta del lead
async function actualizarLead(
  c: Cotizacion,
  leadId: number,
  cambio: CambioPanel,
  defs: Definiciones | undefined,
  avisos: string[],
) {
  try {
    const precios = leerPrecios(c.precios);
    const tocados = new Set(
      (cambio.detalle.cambios ?? []).flatMap(
        (k) =>
          CAMPOS_DE_MEDIDA[k.grupo] ?? CAMPOS_DE_FAMILIA[k.familia ?? ""] ?? [],
      ),
    );
    const equipo = await prepararEquipo(c, avisos);
    const campos = construirCampos(defs?.leads, [
      {
        etiqueta: "Valor de cotización (S/)",
        nombres: ["valor de cotizacion s", "valor de cotizacion"],
        valor: precios && precios.total > 0 ? precios.total : undefined,
      },
      ...(equipo ? camposDeEquipamiento(equipo) : [])
        .filter((e) => tocados.has(e.etiqueta))
        .map((e) => ({ ...e, vaciar: true })),
    ]);
    avisos.push(...campos.faltan);
    const completa = precios && !precios.lineas.some(porConfirmarLinea);
    await enviarSeguro(campos.valores, [], "lead", avisos, (valores) =>
      kommo(`/leads/${leadId}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...(valores.length ? { custom_fields_values: datos(valores) } : {}),
          ...(completa
            ? { tags_to_delete: [{ name: ETIQUETA_MEDIDAS }] }
            : { tags_to_add: [{ name: ETIQUETA_MEDIDAS }] }),
        }),
      }),
    );
  } catch (error) {
    // la nota igual se escribe, con el motivo
    avisos.push(
      `No se pudieron actualizar los campos del lead: ${mensajeDe(error).slice(0, 200)}`,
    );
  }
}

async function enviarCambio(
  cambio: CambioPanel,
  definiciones: () => Promise<Definiciones | undefined>,
): Promise<string> {
  const guardar = (datos: Record<string, unknown>) =>
    supabase(`cotizaciones_cambios?id=eq.${cambio.id}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(datos),
    });
  try {
    const c = await leerCotizacion(cambio.cotizacion_id);
    if (!c?.kommo_lead_id) throw new Error("La cotización no tiene lead");
    const avisos: string[] = [];
    if (cambio.tipo === "medidas")
      await actualizarLead(
        c,
        c.kommo_lead_id,
        cambio,
        await definiciones(),
        avisos,
      );
    await kommo("/leads/notes", {
      method: "POST",
      body: JSON.stringify([
        {
          entity_id: c.kommo_lead_id,
          note_type: "common",
          params: { text: notaDeCambio(c, cambio, avisos) },
        },
      ]),
    });
    await guardar({ kommo_estado: "enviado", kommo_error: null });
    return `cambio ${cambio.id}: enviado (lead ${c.kommo_lead_id})`;
  } catch (error) {
    const motivo = mensajeDe(error);
    console.error(`Cambio ${cambio.id} con error:`, motivo);
    await guardar({ kommo_estado: "error", kommo_error: motivo.slice(0, 500) });
    return `cambio ${cambio.id}: error (${motivo.slice(0, 300)})`;
  }
}

// los cambios pendientes; si no se pueden leer, las cotizaciones siguen igual
async function tomarCambios(): Promise<CambioPanel[]> {
  try {
    const cambios: CambioPanel[] = await (
      await supabase("rpc/tomar_cambios_kommo", { method: "POST", body: "{}" })
    ).json();
    return cambios.sort((a, b) => a.id - b.id);
  } catch (error) {
    console.error(
      "No se pudieron leer los cambios del panel:",
      mensajeDe(error),
    );
    return [];
  }
}

Deno.serve(async (req: Request) => {
  // solo el Database Webhook y pg_cron conocen este secreto
  if (req.headers.get("x-guirose-secreto") !== env("WEBHOOK_SECRETO")) {
    return new Response("No autorizado", { status: 401 });
  }

  try {
    return await atender(req);
  } catch (error) {
    // cualquier fallo inesperado queda en Logs y en la respuesta (net._http_response)
    console.error("Error general:", mensajeDe(error));
    return Response.json(
      { error: mensajeDe(error).slice(0, 500) },
      { status: 500 },
    );
  }
});

async function atender(req: Request): Promise<Response> {
  const cuerpo = await req.json().catch(() => ({}));
  const id: string | undefined = cuerpo?.record?.id;
  const cotizaciones = id
    ? ([await leerCotizacion(id)].filter(Boolean) as Cotizacion[])
    : await leerPendientes();

  // los campos de Kommo se leen una sola vez y solo si hay algo que enviar
  const avisosBase: string[] = [];
  let cargadas: Promise<Definiciones | undefined> | undefined;
  const definiciones = () =>
    (cargadas ??= cargarDefiniciones().catch((error) => {
      avisosBase.push(
        `No se pudieron leer los campos de Kommo: ${mensajeDe(error).slice(0, 200)}`,
      );
      return undefined;
    }));

  const resultados: string[] = [];
  for (const c of cotizaciones)
    resultados.push(await procesar(c, definiciones, avisosBase));

  if (!id)
    for (const cambio of await tomarCambios())
      resultados.push(await enviarCambio(cambio, definiciones));

  if (resultados.length) console.log(JSON.stringify(resultados)); // se ve en la pestaña Logs
  return Response.json({ procesadas: resultados.length, resultados });
}