"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowSquareOutIcon, CircleNotchIcon } from "@phosphor-icons/react/ssr";
import { mensajeDe } from "@/panel/acceso";
import {
  ENLACE_COMPILACIONES,
  cuantosCambios,
  fechaHoraLima,
  hace,
  horaLima,
  type Resumen,
  type Situacion,
} from "@/panel/publicacion";
import type { EstadoWeb } from "@/panel/usePublicacion";

const BOTON_PRINCIPAL =
  "inline-flex min-h-12 touch-manipulation select-none items-center justify-center gap-2 rounded-[10px] bg-guirose-marino px-5 text-[15px] font-semibold text-white transition duration-150 ease-out hover:bg-[#0E3A63] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";
const BOTON_SECUNDARIO =
  "inline-flex min-h-12 touch-manipulation select-none items-center justify-center gap-2 rounded-[10px] border border-[#B9D3EE] bg-white px-5 text-[15px] font-semibold text-guirose-marino transition duration-150 ease-out hover:bg-guirose-espuma active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

// Colores de la franja según la situación de la web
const ESTILO: Record<
  Situacion,
  { caja: string; punto: string; texto: string }
> = {
  "al-dia": {
    caja: "border-[#BFE3CF] bg-[#EEF8F2]",
    punto: "bg-[#0F6B40]",
    texto: "text-[#0B4F30]",
  },
  pendientes: {
    caja: "border-[#F2D49A] bg-[#FFF4DB]",
    punto: "bg-[#B77900]",
    texto: "text-[#5C3B00]",
  },
  publicando: {
    caja: "border-[#B9D3EE] bg-guirose-espuma",
    punto: "bg-guirose-accion",
    texto: "text-guirose-marino",
  },
  "sin-confirmar": {
    caja: "border-[#F1B5B5] bg-[#FDECEC]",
    punto: "bg-[#B42318]",
    texto: "text-[#7A1A12]",
  },
};

// El título y la línea de apoyo de cada situación
function textosDe(r: Resumen): { titulo: string; detalle: string } {
  const pedida = r.minutosDesdePedida ?? 0;
  switch (r.situacion) {
    case "al-dia":
      return {
        titulo: "Web al día",
        detalle: r.generadoEn
          ? `Última publicación: ${fechaHoraLima(r.generadoEn)}`
          : "Los clientes ven lo mismo que hay en el panel.",
      };
    case "pendientes":
      return {
        titulo: `${cuantosCambios(r.sinPublicar)} sin publicar`,
        detalle: "Se publican solos en 5 a 15 minutos.",
      };
    case "publicando":
      return {
        titulo: "Publicando",
        detalle: `Pedida ${hace(pedida)}. Tarda de 2 a 3 minutos.`,
      };
    case "sin-confirmar":
      return {
        titulo: "Sin confirmar",
        detalle: r.pedidaEn
          ? `Pedida a las ${horaLima(r.pedidaEn)}, ${hace(pedida)}.`
          : "La publicación pedida no se confirmó.",
      };
  }
}

type Props = {
  estado: EstadoWeb;
  alPublicar: () => Promise<void>;
  alReintentar: () => void;
};

export default function BarraPublicacion({
  estado,
  alPublicar,
  alReintentar,
}: Props) {
  const [confirmando, setConfirmando] = useState(false);

  if (estado.paso === "cargando")
    return (
      <p
        role="status"
        className="rounded-xl border border-[#D6DEE8] bg-white px-4 py-3.5 text-[14px] text-[#3D4F63]"
      >
        Comprobando el estado de la web…
      </p>
    );

  if (estado.paso === "error")
    return (
      <div
        role="status"
        className="flex flex-col gap-3 rounded-xl border border-[#D6DEE8] bg-white px-4 py-3.5 sm:flex-row sm:items-center"
      >
        <p className="flex-1 text-[14px] leading-normal text-[#3D4F63]">
          No se pudo comprobar el estado de la web. {estado.mensaje}
        </p>
        <button
          type="button"
          onClick={alReintentar}
          className={BOTON_SECUNDARIO}
        >
          Reintentar
        </button>
      </div>
    );

  const { resumen } = estado;
  const { titulo, detalle } = textosDe(resumen);
  const estilo = ESTILO[resumen.situacion];
  const publicando = resumen.situacion === "publicando";
  const sinConfirmar = resumen.situacion === "sin-confirmar";

  return (
    <>
      <div
        className={`flex flex-col gap-3 rounded-xl border px-4 py-3.5 lg:flex-row lg:items-center ${estilo.caja}`}
      >
        <div role="status" className="flex flex-1 items-start gap-3">
          {publicando ? (
            <CircleNotchIcon
              aria-hidden="true"
              weight="bold"
              className={`mt-0.5 h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none ${estilo.texto}`}
            />
          ) : (
            <span
              aria-hidden="true"
              className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${estilo.punto}`}
            />
          )}
          <div className={`flex flex-col gap-0.5 ${estilo.texto}`}>
            <p className="text-[16px] leading-tight font-semibold">{titulo}</p>
            <p className="text-[14px] leading-normal">{detalle}</p>
            {sinConfirmar && (
              <p className="mt-1.5 text-[14px] leading-normal font-medium">
                {resumen.rechazada
                  ? "GitHub no aceptó el pedido, así que la web no se armó. "
                  : "Es probable que la compilación haya fallado. "}
                Revisa «Actions» en GitHub o avisa a sistemas.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={publicando}
            onClick={() => setConfirmando(true)}
            className={
              resumen.situacion === "al-dia"
                ? BOTON_SECUNDARIO
                : BOTON_PRINCIPAL
            }
          >
            {publicando
              ? "Publicando…"
              : sinConfirmar
                ? "Volver a publicar"
                : "Publicar ahora"}
          </button>
          {sinConfirmar && (
            <a
              href={ENLACE_COMPILACIONES}
              target="_blank"
              rel="noopener noreferrer"
              className={BOTON_SECUNDARIO}
            >
              Ver en GitHub
              <ArrowSquareOutIcon
                aria-hidden="true"
                weight="bold"
                className="h-4 w-4"
              />
            </a>
          )}
        </div>
      </div>

      {confirmando && (
        <DialogoPublicar
          sinPublicar={resumen.sinPublicar}
          alPublicar={alPublicar}
          alCerrar={() => setConfirmando(false)}
        />
      )}
    </>
  );
}

// La ventana "¿Publicar ahora?" con Cancelar y Publicar ahora
function DialogoPublicar({
  sinPublicar,
  alPublicar,
  alCerrar,
}: {
  sinPublicar: number;
  alPublicar: () => Promise<void>;
  alCerrar: () => void;
}) {
  const ventana = useRef<HTMLDialogElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // La ventana se crea al abrir y aquí se le pide al navegador que la muestre
  useEffect(() => {
    const dialogo = ventana.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  async function confirmar() {
    setEnviando(true);
    setError(null);
    try {
      await alPublicar();
      ventana.current?.close();
    } catch (e) {
      setError(mensajeDe(e));
      setEnviando(false);
    }
  }

  const que =
    sinPublicar === 0
      ? "No hay cambios nuevos, pero se volverá a armar la web."
      : sinPublicar === 1
        ? "Se publicará el cambio hecho hasta ahora."
        : `Se publicarán los ${sinPublicar} cambios hechos hasta ahora.`;

  return (
    <dialog
      ref={ventana}
      aria-labelledby="titulo-publicar"
      // Esc lo cierra el navegador, aquí solo se avisa al estado
      onClose={alCerrar}
      // Mientras se envía no se deja cerrar con Esc
      onCancel={(e) => enviando && e.preventDefault()}
      className="m-auto w-[min(92vw,460px)] rounded-2xl bg-white p-0 text-guirose-texto shadow-xl transition-[opacity,scale] duration-200 ease-out backdrop:bg-black/60 starting:scale-95 starting:opacity-0 motion-reduce:transition-none"
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <h2
          id="titulo-publicar"
          className="text-[20px] leading-tight font-bold text-guirose-marino"
        >
          ¿Publicar ahora?
        </h2>
        <p className="text-[15px] leading-normal">
          {que} La web se actualiza en 2 a 3 minutos.
        </p>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-[#FDECEC] px-3 py-2.5 text-[14px] leading-normal font-medium text-[#7A1A12]"
          >
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={enviando}
            onClick={() => ventana.current?.close()}
            className={BOTON_SECUNDARIO}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={enviando}
            onClick={confirmar}
            className={BOTON_PRINCIPAL}
          >
            {enviando ? "Pidiendo…" : "Publicar ahora"}
          </button>
        </div>
      </div>
    </dialog>
  );
}