"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CameraIcon } from "@phosphor-icons/react/ssr";
import { ENTREGAS } from "@/contenido/entregas";
import { TITULO } from "./clases";
import FotoAmpliada from "./FotoAmpliada";

const EN_EL_COLLAGE = 5;

export default function Entregas() {
  const mesa = useRef<HTMLDivElement>(null);
  const [ampliada, setAmpliada] = useState<number | null>(null);
  const mover = (pasos: 1 | -1) =>
    setAmpliada((n) =>
      n === null ? n : (n + pasos + ENTREGAS.length) % ENTREGAS.length,
    );

  useEffect(() => {
    const lugar = mesa.current;
    if (!lugar || lugar.getBoundingClientRect().top < window.innerHeight)
      return;
    lugar.dataset.estado = "espera";
    const alVerla = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada.isIntersecting) return;
        lugar.dataset.estado = "caen";
        alVerla.disconnect();
      },
      { rootMargin: "0px 0px -25% 0px" },
    );
    alVerla.observe(lugar);
    return () => alVerla.disconnect();
  }, []);

  return (
    <section
      aria-labelledby="titulo-entregas"
      className="flow-root overflow-clip bg-guirose-espuma text-guirose-marino"
    >
      <div ref={mesa} className="mesa">
        <svg aria-hidden="true" viewBox="0 0 1264 880" className="mesa-ruta">
          <path d="M905 -64C900 60 560 20 470 260S120 420 150 640 520 800 700 740 960 560 1070 600" />
        </svg>

        <div className="mesa-texto">
          <h2 id="titulo-entregas" className={TITULO}>
            Motores que ya tienen dueño
          </h2>
          <p className="mt-4 max-w-[25em] text-[17px] leading-normal text-guirose-texto lg:text-lg lg:leading-[1.55]">
            Motores, accesorios y repuestos que entregamos a nuestros clientes.
          </p>
          <Link
            href="/comunidad"
            className="mt-2 inline-flex min-h-11 items-center rounded-sm text-[17px] font-semibold text-guirose-accion underline underline-offset-[5px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
          >
            Ver más entregas
          </Link>
        </div>

        <ul className="mesa-fotos">
          {ENTREGAS.slice(0, EN_EL_COLLAGE).map((e, i) => (
            <li key={e.foto} className="impresa">
              <button
                type="button"
                onClick={() => setAmpliada(i)}
                aria-label={`Ampliar la foto: ${e.titulo}`}
              >
                <Image src={e.foto} alt={e.alt} width={880} height={1100} />
                <b>{e.titulo}</b>
                {e.lugar && <small>{e.lugar}</small>}
              </button>
            </li>
          ))}
          <li className="impresa-tuya">
            <CameraIcon
              aria-hidden="true"
              weight="light"
              className="m-auto h-14 w-14 text-[#3A73A8]"
            />
            <b>La próxima foto puede ser la tuya</b>
            <Link
              href="/motores"
              className="flex min-h-12 items-center justify-center rounded-xl bg-guirose-accion px-3 py-2 text-center text-base leading-tight font-semibold text-white transition duration-150 ease-out hover:bg-guirose-marino focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-guirose-azul active:scale-[0.97]"
            >
              Cotizar mi motor
            </Link>
          </li>
        </ul>
      </div>

      {ampliada !== null && (
        <FotoAmpliada
          entrega={ENTREGAS[ampliada]}
          alMover={mover}
          alCerrar={() => setAmpliada(null)}
        />
      )}
    </section>
  );
}