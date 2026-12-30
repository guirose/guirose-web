"use client";

import Image from "next/image";
import { ACTIVAS } from "@/contenido/actividades";
import { guardarActividad, useActividad } from "@/contenido/useActividad";

const OPCION =
  "flex w-full cursor-pointer touch-manipulation items-center gap-3 rounded-full border-2 border-[#D9E3EE] bg-white text-[17px] font-semibold text-guirose-marino select-none transition duration-200 ease-out hover:border-guirose-accion active:scale-[0.97] sm:w-auto " +
  "has-checked:border-guirose-accion has-checked:bg-guirose-espuma has-checked:text-[#0059B8] " +
  "has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-guirose-azul";

// Con un solo rubro activo no se pregunta nada
export default function SelectorActividad() {
  const elegida = useActividad();
  if (ACTIVAS.length < 2) return null;

  return (
    <section
      aria-labelledby="titulo-para"
      className="mx-auto max-w-[1440px] px-4 pt-7 sm:px-6 lg:px-[67px] lg:pt-10"
    >
      <h2
        id="titulo-para"
        className="px-2 text-[22px] leading-tight font-bold tracking-[-0.01em] text-guirose-marino sm:px-0 lg:text-[26px]"
      >
        ¿Para qué usarás tu motor?
      </h2>
      <div
        role="radiogroup"
        aria-labelledby="titulo-para"
        className="mt-[18px] flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3"
      >
        {ACTIVAS.map((a) => (
          <label
            key={a.slug}
            className={`${OPCION} min-h-16 py-1.5 pr-6 pl-1.5`}
          >
            <input
              type="radio"
              name="actividad"
              value={a.slug}
              checked={a.slug === elegida}
              onChange={() => guardarActividad(a.slug)}
              className="sr-only"
            />
            <Image
              src={a.foto}
              alt=""
              width={48}
              height={48}
              className="h-12 w-12 rounded-full object-cover"
            />
            {a.nombre}
          </label>
        ))}
        <label
          className={`${OPCION} min-h-14 justify-center px-6 py-1.5 sm:min-h-16`}
        >
          <input
            type="radio"
            name="actividad"
            value="todas"
            checked={elegida === null}
            onChange={() => guardarActividad(null)}
            className="sr-only"
          />
          Ver todos
        </label>
      </div>
    </section>
  );
}