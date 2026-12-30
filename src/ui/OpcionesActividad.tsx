"use client";

import { useId } from "react";
import Image from "next/image";
import type { Actividad } from "@/contenido/actividades";

type Props = {
  actividades: Actividad[];
  elegida: string | null;
  alElegir: (slug: string | null) => void;
  titulo: string;
  tamano: "catalogo" | "hoja" | "tarjeta";
  conTodas?: boolean;
  className?: string;
};

const OPCION =
  "flex w-full cursor-pointer touch-manipulation items-center gap-3 rounded-full border-2 border-[#D9E3EE] bg-white font-semibold text-guirose-marino select-none transition duration-200 ease-out hover:border-guirose-accion active:scale-[0.97] sm:w-auto " +
  "has-checked:border-guirose-accion has-checked:text-[#0059B8] " +
  "has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-guirose-azul";

const TAMANO = {
  catalogo: {
    opcion: "min-h-16 text-[17px] has-checked:bg-guirose-espuma",
    foto: "h-12 w-12",
  },
  hoja: {
    opcion: "min-h-14 text-base has-checked:bg-guirose-espuma",
    foto: "h-10 w-10",
  },
  tarjeta: { opcion: "min-h-13 text-base", foto: "h-10 w-10" },
};

// Las actividades para elegir una, con su foto
export default function OpcionesActividad({
  actividades,
  elegida,
  alElegir,
  titulo,
  tamano,
  conTodas = false,
  className = "",
}: Props) {
  const grupo = useId();
  const medida = TAMANO[tamano];

  return (
    <div
      role="radiogroup"
      aria-labelledby={titulo}
      className={`flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3 ${className}`}
    >
      {actividades.map((a) => (
        <label
          key={a.slug}
          className={`${OPCION} ${medida.opcion} py-1.5 pr-6 pl-1.5`}
        >
          <input
            type="radio"
            name={grupo}
            value={a.slug}
            checked={a.slug === elegida}
            onChange={() => alElegir(a.slug)}
            className="sr-only"
          />
          <Image
            src={a.foto}
            alt=""
            width={48}
            height={48}
            className={`${medida.foto} rounded-full object-cover`}
          />
          {a.nombre}
        </label>
      ))}
      {conTodas && (
        <label
          className={`${OPCION} ${medida.opcion} justify-center px-6 py-1.5`}
        >
          <input
            type="radio"
            name={grupo}
            value="todas"
            checked={elegida === null}
            onChange={() => alElegir(null)}
            className="sr-only"
          />
          Ver todos
        </label>
      )}
    </div>
  );
}