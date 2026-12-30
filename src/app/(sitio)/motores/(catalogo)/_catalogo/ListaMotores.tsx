"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PauseIcon, PlayIcon } from "@phosphor-icons/react/ssr";
import AnimarAlVer from "@/ui/AnimarAlVer";
import { useMovimientoReducido } from "@/ui/useMovimientoReducido";
import { ACTIVAS } from "@/contenido/actividades";
import {
  TIPOS_MOTOR,
  fotosTarjeta,
  idDe,
  infoTipo,
  motoresDe,
  motorPara,
  rutaPara,
  type TipoMotor,
} from "@/contenido/motores";
import { enlaceAsesor } from "@/contenido/navegacion";
import { useActividad } from "@/contenido/useActividad";
import { useMotoresVivos } from "@/contenido/useMotoresVivos";
import TarjetaPotencia from "./TarjetaPotencia";

const colorPastilla: Record<TipoMotor, string> = {
  "2-tiempos": "bg-guirose-rojo",
  "4-tiempos": "bg-guirose-accion",
};

const ENLACE =
  "inline-flex min-h-11 items-center font-semibold text-guirose-accion underline underline-offset-4";

const CAMBIO_MS = 5000; // cada cuánto cambian las fotos

export default function ListaMotores({ tipo }: { tipo: TipoMotor }) {
  const info = infoTipo[tipo];
  const motores = useMotoresVivos(motoresDe(tipo));
  const uso = useActividad();
  const actividad = ACTIVAS.find((a) => a.slug === uso);

  // solo los motores de la actividad elegida, cada uno con sus modelos
  const lista = motores.flatMap((m) => {
    const motor = motorPara(m, uso);
    return motor ? [{ motor, href: rutaPara(m, motor) }] : [];
  });
  const alternan = lista.some((x) => fotosTarjeta(x.motor).length > 1);

  // si no hay ninguno, se ofrece ver el otro tipo
  const otroTipo = TIPOS_MOTOR.find(
    (t) => t !== tipo && motoresDe(t).some((m) => motorPara(m, uso)),
  );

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

      <p
        aria-live="polite"
        className="mt-4 text-base font-semibold text-guirose-marino lg:mt-5 lg:text-lg"
      >
        {actividad ? (
          `Motores para ${actividad.para}`
        ) : (
          <>
            <span className="lg:hidden">Toca</span>
            <span className="hidden lg:inline">Elige</span> un motor para ver su
            ficha.
          </>
        )}
      </p>

      {actividad && lista.length === 0 && (
        <div className="mt-4 rounded-2xl bg-guirose-espuma px-5 py-5 text-base text-guirose-texto lg:text-lg">
          <p>
            Por ahora no hay motores {info.nombre} para {actividad.para} en la
            web.
          </p>
          <p className="mt-2 flex flex-wrap gap-x-6">
            {otroTipo && (
              <Link
                href={`/motores/${otroTipo}`}
                scroll={false}
                className={ENLACE}
              >
                Ver motores {infoTipo[otroTipo].nombre}
              </Link>
            )}
            <a
              href={enlaceAsesor(
                `Hola, busco un motor ${info.nombre} para ${actividad.para}.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={ENLACE}
            >
              Escribir a un asesor
            </a>
          </p>
        </div>
      )}

      {/* con otra "key" React arma la lista de nuevo y las tarjetas vuelven a entrar */}
      <AnimarAlVer
        key={uso ?? "todas"}
        className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-5 md:grid-cols-3 lg:gap-y-5 xl:grid-cols-4"
      >
        {lista.map(({ motor, href }, i) => (
          <TarjetaPotencia
            key={idDe(motor)}
            motor={motor}
            href={href}
            turno={turno}
            indice={i}
          />
        ))}
      </AnimarAlVer>

      {lista.length > 0 && (
        <p className="mt-6 text-sm text-guirose-texto">
          *Imágenes referenciales.
        </p>
      )}
    </section>
  );
}