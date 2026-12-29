"use client";

import { useRef, type ReactNode } from "react";
import Image from "next/image";
import { useRutaDelBote } from "./useRutaDelBote";

export default function Mar({ children }: { children: ReactNode }) {
  const mar = useRef<HTMLDivElement>(null);
  useRutaDelBote(mar);

  return (
    <div ref={mar} className="mar">
      <div aria-hidden="true" className="mar-rizos" />

      <svg aria-hidden="true" className="mar-ruta">
        <path data-ruta="puntos" />
        <path data-ruta="espuma" />
        <path data-ruta="estela" />
      </svg>

      <div data-bote aria-hidden="true" className="mar-bote">
        <Image
          src="/imagenes/portada/bote.webp"
          alt=""
          width={468}
          height={848}
          preload
        />
      </div>

      {children}

    </div>
  );
}