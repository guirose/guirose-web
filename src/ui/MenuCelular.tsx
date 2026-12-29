"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { XIcon } from "@phosphor-icons/react/ssr";
import type { EnlaceMenu } from "@/contenido/navegacion";
import Enlace from "./Enlace";

type Props = {
  menu: EnlaceMenu[];
  asesor: string;
  direccion: string;
  alCerrar: () => void;
};

// El menú del celular: ocupa toda la pantalla
export default function MenuCelular({
  menu,
  asesor,
  direccion,
  alCerrar,
}: Props) {
  const ventana = useRef<HTMLDialogElement>(null);
  const cerrar = () => ventana.current?.close();

  useEffect(() => {
    const dialogo = ventana.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  return (
    <dialog
      ref={ventana}
      aria-label="Menú"
      onClose={alCerrar}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-white p-0 text-guirose-marino transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] starting:translate-x-full motion-reduce:transition-none"
    >
      <div className="flex min-h-full flex-col px-5 pb-[calc(1.75rem+env(safe-area-inset-bottom))]">
        <div className="flex h-[72px] items-center justify-between">
          <Image
            src="/imagenes/logo-pdf.png"
            alt="GUIROSE"
            width={102}
            height={44}
          />
          <button
            type="button"
            onClick={cerrar}
            aria-label="Cerrar el menú"
            className="grid h-11 w-11 touch-manipulation place-items-center rounded-full border border-[#9FB9D0] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
          >
            <XIcon aria-hidden="true" className="h-6 w-6" />
          </button>
        </div>
        <nav aria-label="Menú" className="mt-4 mb-auto">
          <ul>
            {menu.map((e) => (
              <li key={e.texto}>
                <Enlace
                  href={e.href}
                  onClick={cerrar}
                  className="flex min-h-16 items-center border-b border-[#DCE6F0] text-[25px] font-semibold tracking-tight active:bg-guirose-espuma"
                >
                  {e.texto}
                </Enlace>
              </li>
            ))}
          </ul>
        </nav>
        <Enlace
          href={asesor}
          onClick={cerrar}
          className="mt-8 flex min-h-14 items-center justify-center rounded-xl bg-guirose-accion px-6 text-lg font-semibold text-white active:scale-[0.98]"
        >
          Escribir por WhatsApp
        </Enlace>
        <p className="mt-4 text-[15px] leading-normal text-guirose-texto">
          {direccion}
        </p>
      </div>
    </dialog>
  );
}