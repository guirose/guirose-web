"use client";

import { useEffect } from "react";
import { ArrowRightIcon } from "@phosphor-icons/react";
import type { TipoMotor } from "@/contenido/motores";
import { seleccionInicial } from "@/cotizacion/seleccion";
import { useCotizacion } from "@/cotizacion/useCotizacion";
import { ruta } from "@/ruta";
import { botonPrincipal } from "@/app/(sitio)/cotizacion/_cotizacion/estilos";

type Props = { tipo: TipoMotor; modelo: string };

// Modelo de solo motor: no hay nada que elegir, así que se guarda el motor y se pasa directo a los datos del cliente
export default function ContinuarSinEquipo({ tipo, modelo }: Props) {
  const { guardar, listo } = useCotizacion();

  const continuar = () => {
    guardar(seleccionInicial(tipo, modelo, []));
    window.location.replace(ruta("/cotizacion/datos"));
  };

  useEffect(() => {
    if (listo) continuar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo]);

  return (
    <>
      <p
        role="status"
        className="mt-4 text-lg font-semibold text-guirose-marino"
      >
        Preparando tu cotización…
      </p>
      <button
        type="button"
        onClick={continuar}
        className={`${botonPrincipal} mt-4 sm:inline-flex sm:w-auto`}
      >
        Continuar con mis datos
        <ArrowRightIcon aria-hidden="true" className="h-5 w-5" />
      </button>
    </>
  );
}