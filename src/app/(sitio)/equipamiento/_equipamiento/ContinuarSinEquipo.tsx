"use client";

import { useEffect } from "react";
import { ArrowRightIcon } from "@phosphor-icons/react";
import type { TipoMotor } from "@/contenido/motores";
import { seleccionInicial } from "@/cotizacion/seleccion";
import { useCotizacion } from "@/cotizacion/useCotizacion";
import { useUsoDelModelo } from "@/cotizacion/useUsoDelModelo";
import { ruta } from "@/ruta";
import { botonPrincipal } from "@/app/(sitio)/cotizacion/_cotizacion/estilos";

type Props = {
  tipo: TipoMotor;
  modelo: string;
  esperando: boolean; // la base todavía no dice si hoy lleva accesorios
};

// Modelo de solo motor: no hay nada que elegir, así que se guarda el motor y se pasa directo a los datos del cliente
export default function ContinuarSinEquipo({ tipo, modelo, esperando }: Props) {
  const { guardar, listo } = useCotizacion();
  const { uso, falta } = useUsoDelModelo(tipo, modelo);

  const continuar = () => {
    guardar(seleccionInicial(tipo, modelo, [], [], uso));
    window.location.replace(ruta("/cotizacion/datos"));
  };

  useEffect(() => {
    if (listo && !esperando && !falta) continuar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, esperando, falta]);

  return (
    <section className="mt-6 rounded-2xl bg-guirose-espuma p-6 lg:p-8">
      <h2 className="text-[24px] font-bold text-guirose-marino">
        Ya casi estamos
      </h2>
      {!esperando && (
        <p className="mt-2 max-w-[560px] text-lg text-guirose-texto">
          Este modelo se vende solo, sin accesorios. Te llevamos a tus datos
          para terminar tu cotización.
        </p>
      )}
      <p
        role="status"
        className="mt-4 text-lg font-semibold text-guirose-marino"
      >
        Preparando tu cotización…
      </p>
      {!esperando && (
        <button
          type="button"
          onClick={continuar}
          className={`${botonPrincipal} mt-4 sm:inline-flex sm:w-auto`}
        >
          Continuar con mis datos
          <ArrowRightIcon aria-hidden="true" className="h-5 w-5" />
        </button>
      )}
    </section>
  );
}