"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { PackageIcon, XIcon } from "@phosphor-icons/react/ssr";

type Props = {
  foto?: string;
  className?: string;
  // nombre del accesorio, para los lectores de pantalla
  nombre?: string;
  // poner false cuando la foto va dentro de otro botón o de un <summary>
  ampliable?: boolean;
};

// Foto de los accesorios, si no tiene se muestra un ícono
export default function FotoAccesorio({
  foto,
  className = "h-20 w-20 rounded-xl bg-white",
  nombre,
  ampliable = true,
}: Props) {
  const [fallo, setFallo] = useState(false);
  const [abierta, setAbierta] = useState(false);
  const ventana = useRef<HTMLDialogElement>(null);

  // la ventana se crea al abrir y aquí se le pide al navegador que la muestre
  useEffect(() => {
    const dialogo = ventana.current;
    if (abierta && dialogo && !dialogo.open) dialogo.showModal();
  }, [abierta]);

  const hayFoto = Boolean(foto) && !fallo;
  const imagen =
    hayFoto && foto ? (
      <Image
        src={foto}
        alt=""
        width={320}
        height={320}
        onError={() => setFallo(true)}
        className="h-full w-full object-contain p-2 transition-transform duration-150 ease-out group-hover/foto:scale-105 motion-reduce:transition-none"
      />
    ) : (
      <PackageIcon
        aria-hidden="true"
        className="h-10 w-10 text-guirose-accion"
      />
    );

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden ${className}`}
    >
      {hayFoto && ampliable ? (
        <button
          type="button"
          onClick={() => setAbierta(true)}
          aria-label={nombre ? `Ampliar foto de ${nombre}` : "Ampliar foto"}
          className="group/foto flex h-full w-full cursor-zoom-in items-center justify-center focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-guirose-azul"
        >
          {imagen}
        </button>
      ) : (
        imagen
      )}

      {abierta && foto && (
        <dialog
          ref={ventana}
          aria-label={nombre ?? "Foto ampliada"}
          // Esc lo cierra el navegador, aquí solo se avisa al estado
          onClose={() => setAbierta(false)}
          // un clic fuera de la tarjeta cae sobre el propio <dialog>
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close();
          }}
          className="m-auto w-[min(92vw,560px)] overflow-hidden rounded-2xl bg-white p-0 shadow-xl transition-[opacity,scale] duration-200 ease-out backdrop:bg-black/60 starting:scale-95 starting:opacity-0 motion-reduce:transition-none"
        >
          <div className="flex flex-col p-3 sm:p-4">
            <button
              type="button"
              onClick={() => ventana.current?.close()}
              aria-label="Cerrar foto"
              className="flex h-11 w-11 cursor-pointer items-center justify-center self-end rounded-full text-guirose-marino focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
            >
              <XIcon aria-hidden="true" weight="bold" className="h-6 w-6" />
            </button>
            <Image
              src={foto}
              alt={nombre ?? ""}
              width={800}
              height={800}
              className="mx-auto h-auto max-h-[70dvh] w-full object-contain"
            />
          </div>
        </dialog>
      )}
    </div>
  );
}
