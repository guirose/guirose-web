"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  CheckIcon,
  EyeIcon,
  FilePdfIcon,
  HouseIcon,
  WarningIcon,
  WhatsappLogoIcon,
} from "@phosphor-icons/react/ssr";
import {
  fechaLarga,
  leerCotizacionPdf,
  resumenPantalla,
  enLista,
  type DatosPdf,
} from "@/cotizacion/cotizacionPdf";
import type { Envio, EnvioPdf } from "@/cotizacion/envio";
import { ruta } from "@/ruta";
import { botonPrincipal, enlace, plural } from "./estilos";
import VentanaPdf, { type Fallo } from "./VentanaPdf";

type Props = {
  envio: Envio;
  pdf: EnvioPdf;
  // la pantalla de WhatsApp, por si la base no entrega el PDF
  respaldo: ReactNode;
};

type Carga =
  | { estado: "cargando" }
  | { estado: "listo"; datos: DatosPdf }
  | { estado: "sin-pdf" };

const botonSecundario =
  "flex w-full min-h-14 touch-manipulation select-none items-center justify-center gap-2.5 rounded-xl border-2 border-[#0B5E54] px-6 text-base font-semibold text-[#0B5E54] transition duration-150 ease-out hover:bg-[#E8F4F1] active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul sm:text-[17px]";

export default function GraciasPdf({ envio, pdf, respaldo }: Props) {
  const [carga, setCarga] = useState<Carga>({ estado: "cargando" });
  const [abierta, setAbierta] = useState(false);
  const [hojas, setHojas] = useState<string[] | null>(null);
  const [fallo, setFallo] = useState<Fallo>(null);
  // el archivo se arma una sola vez, aunque se abra y se cierre la ventana
  const archivo = useRef<Promise<Blob> | null>(null);
  const trabajando = useRef(false);
  
  // pide los precios a la base una sola vez
  useEffect(() => {
    let vigente = true;
    leerCotizacionPdf(pdf.id).then((lectura) => {
      if (vigente) setCarga(lectura);
    });
    return () => {
      vigente = false;
    };
  }, [pdf.id]);

  if (carga.estado === "sin-pdf") return respaldo;

  if (carga.estado === "cargando") {
    return (
      <div className="mx-auto min-h-[60vh] max-w-[1440px] px-6 pt-10 lg:px-[67px] lg:pt-16">
        <p role="status" className="text-xl font-semibold text-guirose-marino">
          Preparando tu cotización...
        </p>
      </div>
    );
  }

  const { datos } = carga;
  const { elegidos, incluidos, porConfirmar } = resumenPantalla(datos);

  const pedirArchivo = () => {
    archivo.current ??= import("@/cotizacion/pdf/descargar")
      .then(({ armarPdf }) => armarPdf(datos, pdf.nombreMotor, pdf.detalle))
      .catch((error) => {
        archivo.current = null; // para poder intentarlo otra vez
        throw error;
      });
    return archivo.current;
  };

  const ver = async () => {
    setAbierta(true);
    // ya está lista, o todavía se está armando desde la vez anterior
    if (hojas || trabajando.current) return;
    trabajando.current = true;
    setFallo(null);
    let paso: Fallo = "armar";
    try {
      const listo = await pedirArchivo();
      paso = "mostrar";
      const { dibujarPdf } = await import("@/cotizacion/pdf/dibujarPdf");
      setHojas(await dibujarPdf(listo));
    } catch (error) {
      console.error("No se pudo mostrar la cotización:", error);
      setFallo(paso);
    } finally {
      trabajando.current = false;
    }
  };

  const descargar = async () => {
    try {
      const listo = await pedirArchivo();
      const { guardarPdf } = await import("@/cotizacion/pdf/descargar");
      guardarPdf(listo, datos.codigo);
    } catch (error) {
      console.error("No se pudo armar el PDF:", error);
      setFallo("armar");
    }
  };

  const pasos = [
    `Revisa tu PDF: los precios son en soles con IGV y valen hasta el ${fechaLarga(datos.validaHasta)}.`,
    porConfirmar.length > 0
      ? `Tu asesor te escribe para confirmar ${
          porConfirmar.length === 1
            ? "la medida que marcaste"
            : `las ${porConfirmar.length} medidas que marcaste`
        } "No estoy seguro" y el stock.`
      : "Tu asesor te escribe para confirmar el stock y resolver tus dudas.",
    "Recibes la proforma oficial y coordinan el pago y la entrega.",
  ];

  return (
    <div className="mx-auto max-w-[1440px] px-6 pt-10 pb-16 lg:px-[67px] lg:pt-16 lg:pb-20">
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] lg:gap-14">
        <div>
          <span className="gracias-ok flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[#1B7F3B] text-white lg:h-20 lg:w-20">
            <CheckIcon
              aria-hidden="true"
              weight="bold"
              className="h-9 w-9 lg:h-10 lg:w-10"
            />
          </span>
          <h1 className="mt-6 text-[34px] leading-[1.08] font-extrabold tracking-[-0.02em] text-guirose-marino lg:text-[44px]">
            Tu cotización está lista
          </h1>
          <p className="mt-3 max-w-[600px] text-lg leading-normal text-guirose-texto lg:text-[19px]">
            Ábrela para ver el precio de tu motor y de cada accesorio. Desde ahí
            puedes descargarla en PDF. Tu asesor ya recibió tu cotización y te
            escribirá.
          </p>

          <p className="mt-5 inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-[10px] bg-guirose-espuma px-3.5 py-2 text-base text-guirose-marino">
            <span>Código de tu cotización</span>
            <b className="tracking-[0.04em]">{datos.codigo}</b>
          </p>
          {datos.prueba && (
            <p className="mt-3 max-w-[600px] rounded-[10px] bg-[#FDECE7] px-3.5 py-2 text-[15px] leading-snug font-semibold text-[#7E2A0C]">
              Etapa de prueba: los precios del PDF son de ejemplo y no sirven
              para comprar.
            </p>
          )}

          <div className="mt-7 flex flex-col gap-3.5 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={ver}
              className={`${botonPrincipal} sm:inline-flex sm:w-auto`}
            >
              <EyeIcon aria-hidden="true" className="h-6 w-6" />
              Ver mi cotización
            </button>
            <a
              href={envio.enlace}
              target="_blank"
              rel="noopener"
              className={`${botonSecundario} sm:inline-flex sm:w-auto`}
            >
              <WhatsappLogoIcon
                aria-hidden="true"
                className="h-6 w-6 shrink-0"
              />
              <span className="hidden sm:inline">
                Enviar a mi asesor por WhatsApp
              </span>
              <span className="sm:hidden">Escribir por WhatsApp</span>
            </a>
          </div>
          <p className="mt-3 max-w-[600px] text-[15px] leading-normal text-guirose-texto">
            Si prefieres, escríbenos por WhatsApp con tu código y te respondemos
            ahí.
          </p>

          <section aria-labelledby="titulo-sigue" className="mt-10">
            <h2
              id="titulo-sigue"
              className="text-[22px] font-bold text-guirose-marino"
            >
              ¿Qué sigue ahora?
            </h2>
            <ol className="mt-4 flex flex-col gap-3.5">
              {pasos.map((paso, i) => (
                <li
                  key={paso}
                  className="flex items-start gap-3.5 text-[17px] leading-snug text-guirose-marino"
                >
                  <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-guirose-accion font-bold text-white">
                    {i + 1}
                  </span>
                  <span className="pt-1">{paso}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside
          aria-labelledby="titulo-cotizaste"
          className="flex flex-col gap-3.5 rounded-[20px] border-[1.5px] border-guirose-espuma-fuerte bg-[#F5FAFF] p-6"
        >
          <h2
            id="titulo-cotizaste"
            className="text-[22px] font-bold text-guirose-marino"
          >
            Lo que cotizaste
          </h2>
          <div className="rounded-[14px] border border-guirose-espuma-fuerte bg-white px-4 py-3.5">
            <p className="text-[17px] font-semibold text-guirose-marino">
              {pdf.nombreMotor}
            </p>
            <p className="text-sm text-[#3D4F63]">
              {datos.modelo} - {pdf.detalle}
            </p>
          </div>
          {elegidos + incluidos > 0 ? (
            <dl className="text-base">
              {elegidos > 0 && (
                <div className="flex justify-between gap-3 py-1.5">
                  <dt className="text-guirose-texto">
                    Accesorios en tu cotización
                  </dt>
                  <dd className="font-semibold text-guirose-marino tabular-nums">
                    {elegidos}
                  </dd>
                </div>
              )}
              {incluidos > 0 && (
                <div className="flex justify-between gap-3 py-1.5">
                  <dt className="text-guirose-texto">Incluidos sin costo</dt>
                  <dd className="font-semibold text-guirose-marino tabular-nums">
                    {incluidos}
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="text-base text-guirose-texto">
              Tu asesor revisa contigo el equipamiento.
            </p>
          )}
          {porConfirmar.length > 0 && (
            <p
              role="note"
              className="flex items-start gap-2.5 rounded-xl border border-[#F2D49A] bg-[#FFF4DB] px-3.5 py-3 text-[15px] leading-snug text-[#5C3B00]"
            >
              <WarningIcon
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0"
              />
              <span>
                <b>
                  {plural(
                    porConfirmar.length,
                    "medida por confirmar",
                    "medidas por confirmar",
                  )}
                  :
                </b>{" "}
                {enLista(porConfirmar)}. Tu asesor las revisa contigo; en el PDF
                aparecen marcadas.
              </span>
            </p>
          )}
          <p className="flex items-center gap-2.5 rounded-xl border border-guirose-espuma-fuerte bg-white px-3.5 py-3 text-base font-semibold text-guirose-marino">
            <FilePdfIcon
              aria-hidden="true"
              className="h-6 w-6 shrink-0 text-guirose-accion"
            />
            Los precios están en tu PDF.
          </p>
        </aside>
      </div>

      <div className="mt-10 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-6">
        <a
          href={ruta("/")}
          className="inline-flex min-h-[52px] touch-manipulation items-center justify-center gap-2.5 rounded-xl border-2 border-guirose-accion px-6 text-lg font-semibold text-guirose-accion transition duration-150 ease-out hover:bg-guirose-espuma active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
        >
          <HouseIcon aria-hidden="true" className="h-5 w-5" />
          Volver al inicio
        </a>
        <a
          href={ruta("/motores")}
          className={`${enlace} justify-center text-lg`}
        >
          Ver otros motores
        </a>
      </div>
      {abierta && (
        <VentanaPdf
          codigo={datos.codigo}
          hojas={hojas}
          fallo={fallo}
          alDescargar={descargar}
          alReintentar={ver}
          alCerrar={() => setAbierta(false)}
        />
      )}
    </div>
  );
}