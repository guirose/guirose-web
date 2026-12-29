"use client";

import { useRef, type ReactNode } from "react";
import Image from "next/image";
import { useRutaDelBote } from "./useRutaDelBote";

const OLA =
  "M0 40C120 14 240 14 360 34S600 56 720 36 960 14 1080 34 1320 56 1440 40S1680 14 1800 34 2040 56 2160 36 2400 14 2520 34 2760 56 2880 40V100H0Z";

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

      <div aria-hidden="true" className="mar-orilla">
        {[1, 2, 3].map((n) => (
          <svg key={n} viewBox="0 0 2880 100" preserveAspectRatio="none">
            <path d={OLA} />
          </svg>
        ))}
      </div>
    </div>
  );
}