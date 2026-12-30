"use client";

import { useEffect, type ReactNode } from "react";
import {
  fotoDe,
  rutaDe,
  rutaModelo,
  type Motor,
  type Variante,
} from "@/contenido/motores";
import { useEquipoVivo } from "@/contenido/useEquipoVivo";
import { useMotoresVivos } from "@/contenido/useMotoresVivos";
import { useUsoDelModelo } from "@/cotizacion/useUsoDelModelo";
import { ruta } from "@/ruta";
import PasosCotizacion from "@/ui/PasosCotizacion";
import ContinuarSinEquipo from "./ContinuarSinEquipo";
import EquipoPorSistemas from "./EquipoPorSistemas";
import { BarraVivo, PanelVivo } from "./ResumenVivo";

const COLA: Record<number, string> = {
  15: "Cola corta",
  20: "Cola larga",
  25: "Cola extra larga",
};

type Props = {
  motor: Motor;
  variante: Variante;
  children: ReactNode; // las migas, que arma la página
};

// Todo lo que cambia con el equipamiento de hoy: la lista, el resumen y el aviso de solo motor
export default function VistaEquipo({
  motor: publicado,
  variante: variantePublicada,
  children,
}: Props) {
  const [motor] = useMotoresVivos([publicado]);
  const variante =
    motor.variantes.find((v) => v.codigo === variantePublicada.codigo) ??
    variantePublicada;
  const { tipo } = motor;
  const modelo = variante.codigo;
  const { equipo, estado } = useEquipoVivo(tipo, modelo);

  const { falta } = useUsoDelModelo(tipo, modelo);
  const hrefFicha = ruta(rutaModelo(motor, variante));
  useEffect(() => {
    if (falta) window.location.replace(hrefFicha);
  }, [falta, hrefFicha]);

  const nombre = `Mercury ${motor.linea} ${motor.hp} HP`;
  const foto = fotoDe(motor, variante);
  const hrefDatos = ruta("/cotizacion/datos");

  const titulo = (
    <header className="pt-2 pb-2 lg:pb-4">
      <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.02em] text-guirose-marino lg:text-[44px]">
        Equipa tu {nombre}
      </h1>
    </header>
  );

  return (
    <>
      <div className="mx-auto max-w-[1440px] px-6 pb-0 lg:px-[67px]">
        {children}

        {equipo ? (
          <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-10">
            <div className="min-w-0">
              {titulo}

              <EquipoPorSistemas
                tipo={tipo}
                modelo={modelo}
                motor={{
                  nombre,
                  codigo: modelo,
                  rasgos: [
                    variante.control,
                    `${COLA[variante.altura]} ${variante.altura}″`,
                    `Elevación ${variante.inclinacion.toLowerCase()}`,
                  ],
                  foto,
                  hrefCambiar: ruta(rutaDe(motor)),
                }}
                grupos={equipo.ofrece.medidas}
                opcionales={equipo.agregar}
                elegibles={equipo.elegibles}
                porSistema={equipo.porSistema}
                alDia={estado === "vivo"}
              />
            </div>
            <PanelVivo
              tipo={tipo}
              modelo={modelo}
              equipo={equipo}
              foto={foto}
              hrefDatos={hrefDatos}
            />
          </div>
        ) : (
          <>
            {titulo}
            <ContinuarSinEquipo
              tipo={tipo}
              modelo={modelo}
              esperando={estado === "leyendo"}
            />
          </>
        )}
      </div>

      {equipo && (
        <>
          <PasosCotizacion />
          <BarraVivo
            tipo={tipo}
            modelo={modelo}
            equipo={equipo}
            hrefDatos={hrefDatos}
          />
        </>
      )}
    </>
  );
}