import { Font, pdf } from "@react-pdf/renderer";
import { ruta } from "@/ruta";
import type { DatosPdf } from "../cotizacionPdf";
import DocumentoCotizacion from "./DocumentoCotizacion";

const enSitio = (archivo: string) =>
  `${window.location.origin}${ruta(archivo)}`;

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

// arma el PDF en el navegador y lo guarda en Descargas
export async function descargarPdf(
  datos: DatosPdf,
  nombreMotor: string,
  detalle: string,
) {
  registrarFuentes();
  const documento = (
    <DocumentoCotizacion
      datos={datos}
      nombreMotor={nombreMotor}
      detalle={detalle}
      logo={enSitio("/imagenes/logo-pdf.png")}
      foto={(nombre) => enSitio(`/imagenes/pdf/${nombre}.png`)}
    />
  );
  const archivo = await pdf(documento).toBlob();
  const enlace = document.createElement("a");
  const direccion = URL.createObjectURL(archivo);
  enlace.href = direccion;
  enlace.download = `Cotizacion-GUIROSE-${datos.codigo}.pdf`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  // se libera después, para no cortar la descarga en algunos navegadores
  setTimeout(() => URL.revokeObjectURL(direccion), 60_000);
}