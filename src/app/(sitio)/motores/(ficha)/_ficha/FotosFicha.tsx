"use client";

import { useId, useState } from "react";
import Image from "next/image";

type Props = {
  hp: number;
  foto: string; // el motor con fondo transparente
  fotoLancha?: string; // el motor en la embarcación, si la hay
  alt: string;
  altLancha: string;
};

type Modo = "auto" | 1 | 2;

const PUNTOS: { foto: 1 | 2; texto: string }[] = [
  { foto: 1, texto: "Ver la foto 1: el motor" },
  { foto: 2, texto: "Ver la foto 2: en la embarcación" },
];

const TAMANOS = "(min-width: 1024px) 640px, 90vw";

export default function FotosFicha({
  hp,
  foto,
  fotoLancha,
  alt,
  altLancha,
}: Props) {
  const nombre = useId();
  const [modo, setModo] = useState<Modo>("auto");
  // Cómo terminó de cargar la segunda foto. Guarda cuál era: si llega otra, empieza de nuevo
  const [carga, setCarga] = useState<{ foto: string; bien: boolean } | null>(
    null,
  );
  const resultado = carga?.foto === fotoLancha ? carga : null;
  const conLancha = fotoLancha !== undefined && resultado?.bien !== false;
  // La animación espera a que la segunda foto esté lista
  const visible = resultado?.bien ? modo : 1;

  return (
    <div role="group" aria-label="Fotos del motor" data-foto={visible}>
      <div className="relative isolate aspect-4/3 overflow-hidden rounded-2xl bg-white">
        <div className="foto-motor absolute inset-0">
          <span
            aria-hidden="true"
            className="ficha-numero pointer-events-none absolute -bottom-[0.12em] -left-[0.04em] -z-10 text-[190px] leading-none font-extrabold tracking-[-0.04em] text-guirose-accion/10 select-none lg:text-[300px]"
          >
            {hp}
          </span>
          <div className="ficha-foto absolute inset-[5%]">
            <Image
              src={foto}
              alt={alt}
              fill
              preload
              sizes={TAMANOS}
              className="object-contain"
            />
          </div>
        </div>
        {conLancha && (
          <div key={fotoLancha} className="foto-lancha absolute inset-0">
            <Image
              src={fotoLancha}
              alt={altLancha}
              fill
              loading="eager"
              fetchPriority="low"
              sizes={TAMANOS}
              onLoad={() => setCarga({ foto: fotoLancha, bien: true })}
              onError={() => setCarga({ foto: fotoLancha, bien: false })}
              className="object-cover"
            />
          </div>
        )}
      </div>

      {conLancha && (
        <div className="mt-2 flex min-h-11 items-center">
          {PUNTOS.map((p) => (
            <label
              key={p.foto}
              className="relative grid size-11 cursor-pointer touch-manipulation place-items-center rounded-xl has-[:focus-visible]:outline-3 has-[:focus-visible]:-outline-offset-3 has-[:focus-visible]:outline-guirose-azul"
            >
              <input
                type="radio"
                name={nombre}
                checked={modo === p.foto}
                onChange={() => setModo(p.foto)}
                className="sr-only"
              />
              <span className="sr-only">{p.texto}</span>
              <span
                aria-hidden="true"
                className="absolute size-3 rounded-full bg-[#8FB4DA]"
              />
              <span
                aria-hidden="true"
                className={`punto-${p.foto} absolute size-4 rounded-full bg-guirose-accion`}
              />
            </label>
          ))}
          <button
            type="button"
            aria-pressed={modo === "auto"}
            onClick={() => setModo("auto")}
            className="ml-auto inline-flex h-11 touch-manipulation items-center gap-1.5 rounded-full border-[1.5px] border-[#B9D3EE] bg-white px-4 text-[15px] font-semibold text-guirose-marino transition-[background-color,color,transform] duration-150 ease-out select-none active:scale-[0.97] aria-pressed:border-guirose-marino aria-pressed:bg-guirose-marino aria-pressed:text-white motion-reduce:hidden focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-4"
              fill="currentColor"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
            Automático
          </button>
        </div>
      )}
    </div>
  );
}