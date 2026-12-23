"use client";

import { useEffect, useState } from "react";
import { PauseIcon, PlayIcon } from "@phosphor-icons/react/ssr";
import AnimarAlVer from "@/ui/AnimarAlVer";
import { useMovimientoReducido } from "@/ui/useMovimientoReducido";
import {
  fotosTarjeta,
  idDe,
  infoTipo,
  motoresDe,
  type TipoMotor,
} from "@/contenido/motores";
import { useMotoresVivos } from "@/contenido/useMotoresVivos";
import TarjetaPotencia from "./TarjetaPotencia";

const colorPastilla: Record<TipoMotor, string> = {
  "2-tiempos": "bg-guirose-rojo",
  "4-tiempos": "bg-guirose-accion",
};

const CAMBIO_MS = 5000; // cada cuánto cambian las fotos

export default function ListaMotores({ tipo }: { tipo: TipoMotor }) {
  const info = infoTipo[tipo];
  const lista = useMotoresVivos(motoresDe(tipo));
  const alternan = lista.some((m) => fotosTarjeta(m).length > 1);

  // null: todavía no tocó el botón. Se respeta lo que pidió en su equipo
  const [elegido, setElegido] = useState<boolean | null>(null);
  const reducido = useMovimientoReducido();
  const pausado = elegido ?? reducido;

  // 0: mando popero, 1: control remoto. Es uno para todas: cambian juntas
  const [turno, setTurno] = useState(0);
  useEffect(() => {
    if (pausado || !alternan) return;
    const reloj = setInterval(() => setTurno((t) => 1 - t), CAMBIO_MS);
    return () => clearInterval(reloj);
  }, [pausado, alternan]);

  const Icono = pausado ? PlayIcon : PauseIcon;

  return (
    <section aria-labelledby="titulo-lista">
      <header className="border-b-2 border-guirose-espuma-fuerte pb-4 lg:pb-[18px]">
        <h2
          id="titulo-lista"
          className="text-[28px] font-bold leading-[1.1] tracking-[-0.02em] text-guirose-marino lg:text-[40px]"
        >
          {info.titulo}
        </h2>
        <p className="mt-1.5 text-base text-guirose-texto lg:mt-2 lg:text-lg">
          {info.subtitulo}
        </p>
        <div className="mt-3.5 flex min-h-11 items-center justify-between gap-3">
          <span
            aria-hidden="true"
            className={`inline-flex h-[30px] items-center rounded-lg px-3.5 text-[13px] font-bold uppercase tracking-[0.02em] text-white ${colorPastilla[tipo]}`}
          >
            {info.nombre}
          </span>
          {alternan && (
            <button
              type="button"
              onClick={() => setElegido(!pausado)}
              className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-full border-[1.5px] border-[#B9D3EE] bg-white px-4 text-[15px] font-semibold text-guirose-marino transition duration-150 ease-out select-none hover:bg-guirose-espuma active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
            >
              <Icono
                aria-hidden="true"
                weight="fill"
                className="h-[18px] w-[18px]"
              />
              {pausado ? "Alternar fotos" : "Pausar fotos"}
            </button>
          )}
        </div>
      </header>

      <p className="mt-4 text-base font-semibold text-guirose-marino lg:mt-5 lg:text-lg">
        <span className="lg:hidden">Toca</span>
        <span className="hidden lg:inline">Elige</span> un motor para ver su
        ficha.
      </p>

      <AnimarAlVer className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-5 md:grid-cols-3 lg:gap-y-5 xl:grid-cols-4">
        {lista.map((m, i) => (
          <TarjetaPotencia key={idDe(m)} motor={m} turno={turno} indice={i} />
        ))}
      </AnimarAlVer>

      <p className="mt-6 text-sm text-guirose-texto">
        *Imágenes referenciales.
      </p>
    </section>
  );
}