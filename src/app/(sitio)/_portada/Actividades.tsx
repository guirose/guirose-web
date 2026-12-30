"use client";

import { useState } from "react";
import Image from "next/image";
import type { Actividad } from "@/contenido/actividades";
import { guardarActividad } from "@/contenido/useActividad"
import Enlace from "@/ui/Enlace";
import { BOTON_AMARILLO, MARGEN, TITULO } from "./clases";
import Punto from "./Punto";

type Props = {
  actividades: (Actividad & { asesor: string })[]; // con su mensaje de WhatsApp
};

export default function Actividades({ actividades }: Props) {
  const [elegida, setElegida] = useState(
    () => (actividades.find((a) => a.activa) ?? actividades[0]).slug,
  );
  const actual = actividades.find((a) => a.slug === elegida) ?? actividades[0];

  return (
    <section
      id="actividad"
      aria-labelledby="titulo-actividad"
      className={`relative pt-2.5 pb-[60px] md:pt-[70px] md:pb-[100px] ${MARGEN}`}
    >
      <Punto
        escala={0.62}
        className="top-24 left-[87%] md:top-[200px] md:left-1/2"
      />
      <Punto escala={0.4} className="top-[27%] left-1/2 md:hidden" />
      <Punto escala={0.46} className="top-[62%] left-1/2" />
      <Punto
        escala={0.46}
        className="top-[98%] left-[89%] md:top-[97%] md:left-[68%]"
      />

      <h2 id="titulo-actividad" className={`max-w-[9em] ${TITULO}`}>
        ¿Para qué usarás tu motor?
      </h2>

      <div
        role="radiogroup"
        aria-labelledby="titulo-actividad"
        className="mt-9 grid grid-cols-2 gap-x-[74px] gap-y-9 md:mt-[52px] md:grid-cols-[1fr_1fr_150px_1fr_1fr] md:gap-7"
      >
        {actividades.map((a, i) => (
          <label
            key={a.slug}
            className={`actividad block cursor-pointer text-center ${i === 2 ? "md:col-start-4" : ""} ${i % 2 === 1 ? "md:translate-y-[38px]" : ""}`}
          >
            <input
              type="radio"
              name="actividad"
              value={a.slug}
              checked={a.slug === elegida}
              onChange={() => setElegida(a.slug)}
              className="sr-only"
            />
            <span className="actividad-foto">
              <Image
                src={a.foto}
                alt={a.alt}
                width={366}
                height={366}
                className="h-full w-full rounded-full object-cover"
              />
              <svg aria-hidden="true" viewBox="0 0 200 200">
                <circle cx="100" cy="100" r="96" pathLength="60" />
              </svg>
            </span>
            <span className="mt-4 block text-[17px] leading-tight font-semibold md:mt-5 md:text-[21px]">
              {a.nombre}
            </span>
            <span className="mt-1 block text-[15px] text-[#C6DCE4]">
              {a.activa ? "Cotiza en la web" : "Te atiende un asesor"}
            </span>
          </label>
        ))}
      </div>

      <div className="mt-11 flex flex-wrap items-center gap-x-6 gap-y-3.5 md:mt-[84px]">
        <Enlace
          href={actual.activa ? "/motores" : actual.asesor}
          onClick={() => {
            if (actual.activa) guardarActividad(actual.slug);
          }}
          className={BOTON_AMARILLO}
        >
          {actual.activa
            ? `Ver motores para ${actual.para}`
            : "Escribir a un asesor"}
        </Enlace>
        <p
          aria-live="polite"
          className="max-w-[272px] text-[17px] leading-normal text-[#DDEBF0] md:max-w-[340px]"
        >
          {actual.activa
            ? "Elige la potencia y arma tu equipo."
            : "Para esta actividad, un asesor te recomienda el motor por WhatsApp."}
        </p>
      </div>
    </section>
  );
}