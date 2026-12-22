"use client";

import { useEffect, useId, useRef } from "react";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, VENTANA } from "./precios/clases";

type Props = {
  titulo: string;
  texto: string;
  boton: string;
  alCerrar: () => void;
  alConfirmar: () => void;
};

// Pregunta antes de hacer algo que se nota en la web
export default function DialogoConfirmar({
  titulo,
  texto,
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
        <p id={`${id}-texto`} className="text-[15px] leading-normal">
          {texto}
        </p>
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