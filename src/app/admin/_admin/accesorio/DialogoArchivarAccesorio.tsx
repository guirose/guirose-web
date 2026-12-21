"use client";

import { useEffect, useId, useRef } from "react";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, VENTANA } from "../precios/clases";

type Props = {
  nombre: string;
  enModelos: number;
  alCerrar: () => void;
  alConfirmar: () => void;
};

// Confirma antes de archivar un accesorio
export default function DialogoArchivarAccesorio({
  nombre,
  enModelos,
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
      onClose={alCerrar}
      className={VENTANA}
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <h2
          id={`${id}-titulo`}
          className="text-[20px] leading-tight font-bold text-guirose-marino"
        >
          ¿Archivar {nombre}?
        </h2>
        <p className="text-[15px] leading-normal">
          {enModelos > 0
            ? `Está en ${enModelos === 1 ? "1 modelo" : `${enModelos} modelos`}: dejará de salir en su equipamiento y en las cotizaciones nuevas. `
            : ""}
          Pasa al filtro Archivados y se puede restaurar cuando quieras. No se
          borra nada.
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
            Archivar
          </button>
        </div>
      </div>
    </dialog>
  );
}