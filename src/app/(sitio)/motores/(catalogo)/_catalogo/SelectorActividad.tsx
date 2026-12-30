"use client";

import { ACTIVAS } from "@/contenido/actividades";
import { guardarActividad, useActividad } from "@/contenido/useActividad";
import OpcionesActividad from "@/ui/OpcionesActividad";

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
      <OpcionesActividad
        actividades={ACTIVAS}
        elegida={elegida}
        alElegir={guardarActividad}
        titulo="titulo-para"
        tamano="catalogo"
        conTodas
        className="mt-[18px]"
      />
    </section>
  );
}