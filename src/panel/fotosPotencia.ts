import { RUBRO_PESCA } from "@/contenido/fotosLancha.mjs";
import { ErrorPanel } from "./acceso";
import {
  actualizarPotencia,
  clientePotencias,
  mensajeDeBase,
  type FilaPotencia,
  type FotoDeRubro,
  type Mando,
  type ResultadoGuardado,
} from "./potencias";

export type CualFoto = "motor" | "lancha";

type Regla = {
  acepta: string[]; // formatos que se pueden elegir
  ladoMaximo: number; // la foto se achica hasta este tamaño
  respaldo: "image/png" | "image/jpeg"; // si el navegador no sabe crear WebP
};

export const REGLAS: Record<CualFoto, Regla> = {
  motor: {
    acepta: ["image/png", "image/webp"],
    ladoMaximo: 800,
    respaldo: "image/png",
  },
  lancha: {
    acepta: ["image/jpeg", "image/webp"],
    ladoMaximo: 1000,
    respaldo: "image/jpeg",
  },
};

const PESO_ORIGINAL = 15 * 1024 * 1024; // lo que se puede elegir en la computadora
const PIXELES_ORIGINAL = 50_000_000;
const PESO_IDEAL = 300 * 1024;
const PESO_MAXIMO = 512 * 1024; // el mismo límite del bucket "catalogo"

const EXTENSION: Record<string, string> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
};

function dibujar(imagen: ImageBitmap, escala: number): HTMLCanvasElement {
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.round(imagen.width * escala));
  lienzo.height = Math.max(1, Math.round(imagen.height * escala));
  const contexto = lienzo.getContext("2d");
  if (!contexto)
    throw new ErrorPanel(
      "Tu navegador no pudo preparar la foto. Prueba con Chrome o Edge.",
    );
  contexto.imageSmoothingQuality = "high";
  contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  return lienzo;
}

function tieneTransparencia(lienzo: HTMLCanvasElement): boolean {
  const { data } = lienzo
    .getContext("2d")!
    .getImageData(0, 0, lienzo.width, lienzo.height);
  let transparentes = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 16) transparentes++;
  return transparentes / (data.length / 4) >= 0.05;
}

function aArchivo(
  lienzo: HTMLCanvasElement,
  formato: string,
  calidad: number,
): Promise<Blob | null> {
  return new Promise((listo) => lienzo.toBlob(listo, formato, calidad));
}

// Revisa la foto elegida y devuelve una copia liviana lista para subir
export async function prepararFoto(
  archivo: File,
  cual: CualFoto,
): Promise<Blob> {
  const regla = REGLAS[cual];
  if (!regla.acepta.includes(archivo.type))
    throw new ErrorPanel(
      cual === "motor"
        ? "Esta foto debe ser PNG o WebP con fondo transparente."
        : "Esta foto debe ser JPG o WebP.",
    );
  if (archivo.size > PESO_ORIGINAL)
    throw new ErrorPanel("La foto pesa más de 15 MB. Elige una más liviana.");

  // Si el archivo no es una imagen de verdad, el navegador no lo puede abrir
  let imagen: ImageBitmap;
  try {
    imagen = await createImageBitmap(archivo, {
      imageOrientation: "from-image",
    });
  } catch {
    throw new ErrorPanel("El archivo está dañado o no es una imagen.");
  }

  try {
    const { width: ancho, height: alto } = imagen;
    if (ancho * alto > PIXELES_ORIGINAL)
      throw new ErrorPanel("La foto es demasiado grande. Elige una más chica.");
    if (cual === "motor" && Math.max(ancho, alto) < 500)
      throw new ErrorPanel(
        `La foto mide ${ancho} x ${alto} px y se vería borrosa. Usa una de 500 px o más.`,
      );
    if (cual === "lancha") {
      if (ancho < 800 || alto < 500)
        throw new ErrorPanel(
          `La foto mide ${ancho} x ${alto} px y se vería borrosa. Usa una de 800 x 500 px o más.`,
        );
      const proporcion = ancho / alto;
      if (proporcion < 1.2 || proporcion > 1.9)
        throw new ErrorPanel(
          "La foto debe ser horizontal, parecida a 4:3. Recórtala y vuelve a subirla.",
        );
    }

    const inicial = Math.min(1, regla.ladoMaximo / Math.max(ancho, alto));
    let mejor: Blob | null = null;
    for (const reduccion of [1, 0.8, 0.65]) {
      const lienzo = dibujar(imagen, inicial * reduccion);
      if (reduccion === 1 && cual === "motor" && !tieneTransparencia(lienzo))
        throw new ErrorPanel(
          "La foto no tiene fondo transparente. Quítale el fondo y vuelve a subirla.",
        );
      for (const calidad of [0.9, 0.8, 0.7]) {
        let copia = await aArchivo(lienzo, "image/webp", calidad);
        if (copia && copia.type !== "image/webp")
          copia = await aArchivo(lienzo, regla.respaldo, calidad);
        if (copia && (!mejor || copia.size < mejor.size)) mejor = copia;
        if (mejor && mejor.size <= PESO_IDEAL) return mejor;
      }
      if (mejor && mejor.size <= PESO_MAXIMO) return mejor;
    }
    throw new ErrorPanel(
      "No se pudo bajar la foto a 512 KB. Prueba con una más simple o más chica.",
    );
  } finally {
    imagen.close();
  }
}

function alAzar(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}

function mensajeDeSubida(error: unknown): string {
  const estado = String((error as { statusCode?: string }).statusCode ?? "");
  if (estado === "403" || estado === "401")
    return "Tu sesión no tiene permiso para subir fotos. Cierra sesión y vuelve a entrar.";
  if (estado === "413") return "La foto pesa más de 512 KB.";
  if (estado === "415") return "Ese formato de foto no se acepta.";
  return "No se pudo subir la foto. Revisa tu conexión e inténtalo de nuevo.";
}

export async function subirArchivo(
  dueno: `potencia-${number}` | `modelo-${number}`,
  cual: CualFoto,
  archivo: File,
): Promise<string> {
  const copia = await prepararFoto(archivo, cual);
  return subirCopia(`motores/${dueno}-${cual}`, copia);
}

export async function subirCopia(inicio: string, copia: Blob): Promise<string> {
  const ruta = `${inicio}-${alAzar()}.${EXTENSION[copia.type]}`;
  const { error } = await clientePotencias()
    .storage.from("catalogo")
    .upload(ruta, copia, {
      contentType: copia.type,
      cacheControl: "31536000",
      upsert: false, // nunca reemplaza un archivo que ya existe
    });
  if (error) throw new ErrorPanel(mensajeDeSubida(error));
  return ruta;
}

export type LugarFoto =
  | { mando: Mando; cual: "motor" }
  | { mando: Mando; cual: "lancha"; rubro: FotoDeRubro };

const columnaDe = ({ mando, cual }: LugarFoto) =>
  `${cual === "motor" ? "foto" : "lancha"}_${mando}`;

// Solo guarda si nadie cambió esa foto antes
async function guardarFotoDeRubro(
  potencia: FilaPotencia,
  mando: Mando,
  rubro: FotoDeRubro,
  ruta: string | null,
): Promise<ResultadoGuardado> {
  const tabla = clientePotencias().from("motor_fotos_rubro");
  const lugar = { motor_id: potencia.id, uso_id: rubro.id, mando };

  if (rubro.foto === null) {
    const { error } = await tabla.insert({ ...lugar, foto: ruta });
    if (error?.code === "23505") return "conflicto";
    if (error) throw new ErrorPanel(mensajeDeBase(error));
    return "guardado";
  }

  const antes = { ...lugar, foto: rubro.foto };
  const { data, error } = ruta
    ? await tabla.update({ foto: ruta }).match(antes).select("mando")
    : await tabla.delete().match(antes).select("mando");
  if (error) throw new ErrorPanel(mensajeDeBase(error));
  return data.length === 0 ? "conflicto" : "guardado";
}

function guardarFoto(
  potencia: FilaPotencia,
  lugar: LugarFoto,
  ruta: string | null,
): Promise<ResultadoGuardado> {
  if (lugar.cual === "lancha" && lugar.rubro.slug !== RUBRO_PESCA)
    return guardarFotoDeRubro(potencia, lugar.mando, lugar.rubro, ruta);
  return actualizarPotencia(potencia, { [columnaDe(lugar)]: ruta });
}

export async function subirFoto(
  potencia: FilaPotencia,
  lugar: LugarFoto,
  archivo: File,
): Promise<ResultadoGuardado> {
  const ruta = await subirArchivo(
    `potencia-${potencia.id}`,
    lugar.cual,
    archivo,
  );
  return guardarFoto(potencia, lugar, ruta);
}

export function quitarFoto(
  potencia: FilaPotencia,
  lugar: LugarFoto,
): Promise<ResultadoGuardado> {
  return guardarFoto(potencia, lugar, null);
}