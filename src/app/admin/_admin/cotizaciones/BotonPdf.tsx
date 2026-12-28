"use client";

import { useRef, useState } from "react";
import { DownloadSimpleIcon, FilePdfIcon } from "@phosphor-icons/react/ssr";
import VentanaPdf, {
  type AvisoPdf,
  type Fallo,
} from "@/app/(sitio)/cotizacion/_cotizacion/VentanaPdf";
import { buscarVariante, esTipoMotor } from "@/contenido/motores";
import { enLista, type DatosPdf } from "@/cotizacion/cotizacionPdf";
import { describirMotor } from "@/cotizacion/resolver";
import { mensajeDe } from "@/panel/acceso";
import { textoMotor, type Cotizacion } from "@/panel/cotizaciones";
import { pedirPdf, pedirPdfCompleto, type Cambios } from "@/panel/medidas";
import { BOTON_SECUNDARIO } from "../precios/clases";

type Props = {
  c: Cotizacion;
  cambios: Cambios; // lo elegido y todavía sin guardar
  confirmadas: boolean; // si el asesor ya guardó algún cambio
};

// El nombre del motor y su detalle, como los pone la web al cotizar
function textosDelMotor(c: Cotizacion) {
  const tiempos = textoMotor(c.tipoMotor);
  const encontrado = esTipoMotor(c.tipoMotor)
    ? buscarVariante(c.tipoMotor, c.modelo)
    : undefined;
  if (encontrado) {
    const d = describirMotor(encontrado.motor, encontrado.variante);
    return {
      nombreMotor: d.nombreMotor,
      detalle: [tiempos, ...d.caracteristicas].join(" - "),
    };
  }
  // un modelo que ya no está en el catálogo: se usa lo que guardó la cotización
  const linea = c.precios?.lineas.find((l) => l.seccion === "motor")?.nombre;
  return {
    nombreMotor: (linea ?? "Mercury").replace(c.modelo, "").trim(),
    detalle: tiempos,
  };
}

function avisoDe(
  datos: DatosPdf,
  sinGuardar: boolean,
  confirmadas: boolean,
): AvisoPdf {
  if (sinGuardar)
    return {
      tono: "aviso",
      texto: "Así quedaría el PDF. Estos cambios todavía no están guardados.",
    };
  const nuevo = [
    ...(confirmadas ? ["los cambios guardados"] : []),
    ...(datos.cortesias.length > 0 ? ["las cortesías agregadas"] : []),
  ];
  return nuevo.length > 0
    ? { tono: "ok", texto: `Así está el PDF, con ${enLista(nuevo)}.` }
    : { tono: "info", texto: "Así está el PDF que recibió el cliente." };
}

// «Ver PDF»: arma el PDF en ese momento y lo muestra, sin descargarlo
export default function BotonPdf({ c, cambios, confirmadas }: Props) {
  const [abierta, setAbierta] = useState(false);
  const [hojas, setHojas] = useState<string[] | null>(null);
  const [fallo, setFallo] = useState<Fallo>(null);
  const [mensaje, setMensaje] = useState<string>();
  const [aviso, setAviso] = useState<AvisoPdf>();
  // cada pedido tiene su turno: si se cierra la ventana, el anterior ya no cuenta
  const turno = useRef(0);

  async function ver() {
    const mio = ++turno.current;
    setAbierta(true);
    setHojas(null);
    setFallo(null);
    setMensaje(undefined);
    setAviso(undefined);
    let paso: Fallo = "armar";
    try {
      const datos = await pedirPdf(c.id, cambios);
      if (mio !== turno.current) return;
      setAviso(avisoDe(datos, Object.keys(cambios).length > 0, confirmadas));
      const { nombreMotor, detalle } = textosDelMotor(c);
      const { armarPdf } = await import("@/cotizacion/pdf/descargar");
      const archivo = await armarPdf(datos, nombreMotor, detalle);
      paso = "mostrar";
      const { dibujarPdf } = await import("@/cotizacion/pdf/dibujarPdf");
      const listas = await dibujarPdf(archivo);
      if (mio !== turno.current) {
        listas.forEach((h) => URL.revokeObjectURL(h));
        return;
      }
      setHojas(listas);
    } catch (e) {
      if (mio !== turno.current) return;
      console.error("No se pudo mostrar el PDF:", e);
      setMensaje(
        paso === "armar"
          ? mensajeDe(e)
          : "No se pudo mostrar el PDF aquí. Cierra esta ventana y vuelve a intentarlo.",
      );
      setFallo(paso);
    }
  }

  function cerrar() {
    turno.current++;
    hojas?.forEach((h) => URL.revokeObjectURL(h));
    setHojas(null);
    setAbierta(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={ver}
        disabled={!c.precios}
        className={BOTON_SECUNDARIO}
      >
        <FilePdfIcon aria-hidden="true" className="h-5 w-5" />
        {c.precios ? "Ver PDF" : "Sin precios"}
      </button>
      {abierta && (
        <VentanaPdf
          titulo="Vista previa del PDF"
          codigo={c.codigo}
          aviso={aviso}
          hojas={hojas}
          fallo={fallo}
          mensajeFallo={mensaje}
          alReintentar={ver}
          alCerrar={cerrar}
        />
      )}
    </>
  );
}

export function DescargarPdf( { c }: { c: Cotizacion }) {
  const [armando, setArmando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function descargar() {
    setArmando(true);
    setError(null);
    try {
      const datos = await pedirPdfCompleto(c.id);
      const { nombreMotor, detalle } = textosDelMotor(c);
      const { armarPdf, guardarPdf } =
        await import("@/cotizacion/pdf/descargar");
      guardarPdf(await armarPdf(datos, nombreMotor, detalle), c.codigo);
    } catch (e) {
      console.error("No se pudo descargar el PDF:", e);
      setError(mensajeDe(e));
    } finally {
      setArmando(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={descargar}
        disabled={armando}
        className={BOTON_SECUNDARIO}
      >
        <DownloadSimpleIcon aria-hidden="true" className="h-5 w-5" />
        {armando ? "Preparando…" : "Descargar PDF"}
      </button>
      {error && (
        <p role="alert" className="w-full font-semibold text-[#B3261E]">
          {error}
        </p>
      )}
    </>
  );
}