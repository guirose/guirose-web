"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import {
  CaretLeftIcon,
  CaretRightIcon,
  XIcon,
} from "@phosphor-icons/react/ssr";
import type { Entrega } from "@/contenido/entregas";

type Props = {
  entrega: Entrega;
  alMover: (pasos: 1 | -1) => void;
  alCerrar: () => void;
};

const REDONDO =
  "grid h-[54px] w-[54px] shrink-0 touch-manipulation place-items-center rounded-full bg-white text-guirose-marino transition-transform duration-150 ease-out active:scale-[0.95] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#FFC533]";

export default function FotoAmpliada({ entrega, alMover, alCerrar }: Props) {
  const ventana = useRef<HTMLDialogElement>(null);
  const cerrar = () => ventana.current?.close();

  useEffect(() => {
    const dialogo = ventana.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  return (
    <dialog
      ref={ventana}
      aria-label="Foto ampliada"
      onClose={alCerrar}
      onClick={(e) => {
        if (e.target === e.currentTarget) cerrar(); // tocó fuera de la foto
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") alMover(-1);
        if (e.key === "ArrowRight") alMover(1);
      }}
      className="ampliada"
    >
      <figure>
        <Image
          key={entrega.foto}
          src={entrega.foto}
          alt={entrega.alt}
          width={880}
          height={1100}
        />
        <figcaption aria-live="polite">
          <b>{entrega.titulo}</b>
          {entrega.lugar}
        </figcaption>
      </figure>
      <button
        type="button"
        onClick={() => alMover(-1)}
        aria-label="Foto anterior"
        className={`ampliada-antes ${REDONDO}`}
      >
        <CaretLeftIcon aria-hidden="true" className="h-6 w-6" />
      </button>
      <button
        type="button"
        onClick={() => alMover(1)}
        aria-label="Foto siguiente"
        className={`ampliada-sigue ${REDONDO}`}
      >
        <CaretRightIcon aria-hidden="true" className="h-6 w-6" />
      </button>
      <button
        type="button"
        onClick={cerrar}
        aria-label="Cerrar la foto"
        className={`ampliada-cerrar ${REDONDO}`}
      >
        <XIcon aria-hidden="true" className="h-6 w-6" />
      </button>
    </dialog>
  );
}