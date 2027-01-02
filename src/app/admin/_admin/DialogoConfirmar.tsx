"use client";

import { useEffect, useId, useRef } from "react";
import { CheckIcon } from "@phosphor-icons/react";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, VENTANA } from "./precios/clases";

type Props = {
  titulo: string;
  texto: string;
  puntos?: string[];
  boton: string;
  alCerrar: () => void;
  alConfirmar: () => void;
};

// Pregunta antes de hacer algo que se nota en la web
export default function DialogoConfirmar({
  titulo,
  texto,
  puntos = [],
  boton,
  alCerrar,
  alConfirmar,
}: Props) {
  const ventana = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialogo = ventana.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  return (
    <dialog
      ref={ventana}
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-texto`}
      onClose={alCerrar}
      className={VENTANA}
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <h2
          id={`${id}-titulo`}
          className="text-[20px] leading-tight font-bold text-guirose-marino"
        >
          {titulo}
        </h2>
        <div id={`${id}-texto`} className="flex flex-col gap-4">
          {puntos.length > 0 && (
            <ul className="flex flex-col gap-3">
              {puntos.map((p) => (
                <li key={p} className="flex gap-3 text-[15px] leading-normal">
                  <CheckIcon
                    aria-hidden="true"
                    weight="bold"
                    className="mt-0.5 size-5 shrink-0 text-guirose-accion"
                  />
                  {p}
                </li>
              ))}
            </ul>
          )}
          <p className="text-[15px] leading-normal">{texto}</p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => ventana.current?.close()}
            className={BOTON_SECUNDARIO}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              alConfirmar();
              ventana.current?.close();
            }}
            className={BOTON_PRINCIPAL}
          >
            {boton}
          </button>
        </div>
      </div>
    </dialog>
  );
}