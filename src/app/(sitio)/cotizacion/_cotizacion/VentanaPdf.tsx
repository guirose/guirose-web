"use client";

import { useEffect, useRef, useState } from "react";
import {
  DownloadSimpleIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
  XIcon,
} from "@phosphor-icons/react/ssr";
import { botonPrincipal } from "./estilos";

export type Fallo = "armar" | "mostrar" | null;

export type AvisoPdf = { tono: "info" | "aviso" | "ok"; texto: string };

const TONO: Record<AvisoPdf["tono"], string> = {
  info: "bg-guirose-espuma text-[#0B3A66]",
  aviso: "bg-[#FFF4DB] texto-[#5C3B00]",
  "ok": "bg-[#E3F3EA] text-[#8B4F30]",
};

type Props = {
  titulo?: string;
  aviso?: AvisoPdf
  mensajeFallo?: string;
  codigo: string;
  hojas: string[] | null; // null mientras se arma
  fallo: Fallo;
  alDescargar?: () => void;
  alReintentar: () => void;
  alCerrar: () => void;
};

const redondo =
  "flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-full text-guirose-marino transition duration-150 ease-out hover:bg-guirose-espuma active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul disabled:opacity-40";

// Ventana con la vista previa del PDF
export default function VentanaPdf({
  titulo = "Tu cotización",
  aviso,
  mensajeFallo,
  codigo,
  hojas,
  fallo,
  alDescargar,
  alReintentar,
  alCerrar,
}: Props) {
  const ventana = useRef<HTMLDialogElement>(null);
  const [ampliado, setAmpliado] = useState(false);

  useEffect(() => {
    const dialogo = ventana.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
    // la página de atrás no se mueve mientras se lee
    const antes = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = antes;
    };
  }, []);

  return (
    <dialog
      ref={ventana}
      aria-labelledby="titulo-pdf"
      onClose={alCerrar}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-white p-0 text-guirose-marino shadow-2xl transition-[opacity,scale] duration-200 ease-out backdrop:bg-[#082B4C]/70 sm:m-auto sm:h-[92dvh] sm:w-[min(94vw,960px)] sm:rounded-2xl starting:scale-[0.97] starting:opacity-0 motion-reduce:transition-none"
    >
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center gap-2 border-b border-guirose-espuma-fuerte py-2.5 pr-2.5 pl-4 sm:pl-6">
          <div className="min-w-0 flex-1">
            <h2
              id="titulo-pdf"
              className="text-[19px] leading-tight font-bold sm:text-[22px]"
            >
              {titulo}
            </h2>
            <p className="text-[14px] text-guirose-texto sm:text-[15px]">
              {codigo}
              {hojas && ` - ${hojas.length} hojas`}
            </p>
          </div>
          <button
            type="button"
            disabled={!hojas}
            aria-pressed={ampliado}
            aria-label={ampliado ? "Ver la hoja completa" : "Ampliar"}
            onClick={() => setAmpliado((a) => !a)}
            className={redondo}
          >
            {ampliado ? (
              <MagnifyingGlassMinusIcon
                aria-hidden="true"
                className="h-6 w-6"
              />
            ) : (
              <MagnifyingGlassPlusIcon aria-hidden="true" className="h-6 w-6" />
            )}
          </button>
          <button
            type="button"
            onClick={() => ventana.current?.close()}
            aria-label="Cerrar"
            className={redondo}
          >
            <XIcon aria-hidden="true" weight="bold" className="h-6 w-6" />
          </button>
        </header>

        {aviso && (
          <p
            role="status"
            className={`shrink-0 px-4 py-2.5 text-[15px] leading-snug font-medium sm:px-6 ${TONO[aviso.tono]}`}
          >
            {aviso.texto}
          </p>
        )}

        <div
          tabIndex={0}
          role="region"
          aria-label="Hojas de la cotización"
          className="min-h-0 flex-1 overflow-auto overscroll-contain bg-[#DDE6EE] p-2.5 sm:p-6"
        >
          {fallo ? (
            <p
              role="status"
              className="mx-auto mt-10 max-w-[420px] text-center text-lg"
            >
              {mensajeFallo ??
                (fallo === "mostrar"
                  ? "No pudimos mostrar la cotización aquí. Descárgala para verla en tu teléfono o computadora."
                  : "No pudimos armar tu cotización. Inténtalo otra vez o escríbenos por WhatsApp con tu código.")}
            </p>
          ) : hojas ? (
            <div
              className={`mx-auto flex flex-col gap-3 sm:gap-6 ${ampliado ? "w-[230%] sm:w-[150%]" : "w-full max-w-[820px]"}`}
            >
              {hojas.map((hoja, i) => (
                // eslint-disable-next-line @next/next/no-img-element -- es un dibujo hecho en el navegador
                <img
                  key={hoja}
                  src={hoja}
                  alt={`Hoja ${i + 1} de ${hojas.length}`}
                  className="block h-auto w-full bg-white shadow-md"
                />
              ))}
            </div>
          ) : (
            <div className="mx-auto w-full max-w-[820px]">
              <p
                role="status"
                className="pt-2 pb-4 text-center text-lg font-semibold"
              >
                Armando la cotización...
              </p>
              <div
                aria-hidden="true"
                className="aspect-[210/297] w-full animate-pulse bg-white shadow-md motion-reduce:animate-none"
              />
            </div>
          )}
        </div>

        {(alDescargar || fallo === "armar") && (
          <footer className="shrink-0 border-t border-guirose-espuma-fuerte bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex sm:items-center sm:justify-between sm:gap-6 sm:px-6">
            <p className="hidden text-[15px] text-guirose-texto sm:block">
              {alDescargar &&
                "Guárdala para revisarla con calma o compartirla."}
            </p>
            <button
              type="button"
              onClick={fallo === "armar" ? alReintentar : alDescargar}
              disabled={!hojas && !fallo}
              className={`${botonPrincipal} disabled:cursor-wait disabled:opacity-60 sm:inline-flex sm:w-auto`}
            >
              {fallo !== "armar" && (
                <DownloadSimpleIcon aria-hidden="true" className="h-6 w-6" />
              )}
              {fallo === "armar" ? "Intentar otra vez" : "Descargar PDF"}
            </button>
          </footer>
        )}
      </div>
    </dialog>
  );
}