"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import BarraCatalogo from "@/ui/BarraCatalogo";
import {
  TIPOS_MOTOR,
  idDe,
  infoTipo,
  motorPara,
  motoresDe,
} from "@/contenido/motores";
import { useActividad } from "@/contenido/useActividad";

function EnlaceBarra(props: ComponentProps<typeof Link>) {
  return <Link scroll={false} {...props} />;
}

export default function BarraMotores() {
  const camino = usePathname();
  const uso = useActividad();
  // /motores muestra 4 tiempos por defecto
  const tipoActivo = camino.includes("2-tiempos") ? "2-tiempos" : "4-tiempos";

  const tipos = TIPOS_MOTOR.map((tipo) => {
    const lista = motoresDe(tipo).filter((m) => motorPara(m, uso));
    return {
      id: tipo,
      titulo: infoTipo[tipo].nombre,
      cantidad: lista.length,
      href: `/motores/${tipo}`,
      activo: tipo === tipoActivo,
      potencias: lista.map((m)  => ({ hp: m.hp, href: `#${idDe(m)}` })),
    };
  });

  return <BarraCatalogo tipos={tipos} enlace={EnlaceBarra} />;
}