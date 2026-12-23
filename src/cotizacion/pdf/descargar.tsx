import { Font, pdf } from "@react-pdf/renderer";
import { fotoStorage } from "@/contenido/fotos";
import { ruta } from "@/ruta";
import { quitarAviso, type DatosPdf } from "../cotizacionPdf";
import DocumentoCotizacion from "./DocumentoCotizacion";
import { fotoDeLinea, fotoDeMotor } from "./fotosPdf";

const enSitio = (archivo: string) =>
  `${window.location.origin}${ruta(archivo)}`;

const LADO_MAXIMO = 300;

async function fotoComoPng(direccion: string): Promise<string | undefined> {
  try {
    const respuesta = await fetch(direccion);
    if (!respuesta.ok) return undefined;
    const imagen = await createImageBitmap(await respuesta.blob());
    const escala = Math.min(
      1,
      LADO_MAXIMO / Math.max(imagen.width, imagen.height),
    );
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    const contexto = lienzo.getContext("2d");
    if (!contexto) return undefined;
    contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    imagen.close();
    return lienzo.toDataURL("image/png");
  } catch {
    return undefined;
  }
}

// primero la foto de la base de datos, si no hay o no carga, la que ya está en el sitio
// Las dos pasan por la funcion fotoComoPng, que las achica: el PDF no carga las fotos grandes
async function elegirFoto(
  rutaEnBase: string | null,
  respaldo: string | undefined,
): Promise<string | undefined> {
  const direccion = fotoStorage(rutaEnBase);
  const deLaBase = direccion ? await fotoComoPng(direccion) : undefined;
  if (deLaBase) return deLaBase;
  if (!respaldo) return undefined;
  return (await fotoComoPng(enSitio(respaldo))) ?? enSitio(respaldo);
}

let fuentesListas = false;

function registrarFuentes() {
  if (fuentesListas) return;
  Font.register({
    family: "Poppins",
    fonts: [
      {
        src: enSitio("/fuentes/poppins-latin-400-normal.woff"),
        fontWeight: 400,
      },
      {
        src: enSitio("/fuentes/poppins-latin-600-normal.woff"),
        fontWeight: 600,
      },
      {
        src: enSitio("/fuentes/poppins-latin-700-normal.woff"),
        fontWeight: 700,
      },
      {
        src: enSitio("/fuentes/poppins-latin-800-normal.woff"),
        fontWeight: 800,
      },
    ],
  });
  Font.registerHyphenationCallback((palabra) => [palabra]);
  fuentesListas = true;
}

// arma el PDF en el navegador y devuelve el archivo, sin guardarlo
export async function armarPdf(
  datos: DatosPdf,
  nombreMotor: string,
  detalle: string,
): Promise<Blob> {
  registrarFuentes();

  // una foto por línea (clave: el nombre de la línea) y la del motor
  const fotos = new Map<string, string>();
  await Promise.all(
    datos.lineas
      .filter((l) => l.seccion !== "motor")
      .map(async (l) => {
        const src = await elegirFoto(
          l.foto,
          fotoDeLinea(quitarAviso(l.nombre)),
        );
        if (src) fotos.set(l.nombre, src);
      }),
  );
  const fotoMotor = await elegirFoto(
    datos.fotoMotor,
    fotoDeMotor(datos.tipoMotor, datos.modelo),
  );

  const documento = (
    <DocumentoCotizacion
      datos={datos}
      nombreMotor={nombreMotor}
      detalle={detalle}
      logo={enSitio("/imagenes/logo-pdf.png")}
      fotoLinea={(nombre) => fotos.get(nombre)}
      fotoMotor={fotoMotor}
    />
  );
  return pdf(documento).toBlob();
}

// guarda en Descargas un PDF que ya está armado
export function guardarPdf(archivo: Blob, codigo: string) {
  const enlace = document.createElement("a");
  const direccion = URL.createObjectURL(archivo);
  enlace.href = direccion;
  enlace.download = `Cotizacion-GUIROSE-${codigo}.pdf`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(direccion), 60_000);
}