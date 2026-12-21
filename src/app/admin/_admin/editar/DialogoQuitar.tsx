"use client";

import { useEffect, useId, useRef } from "react";
import type { Pieza } from "@/panel/equipamiento";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, VENTANA } from "../precios/clases";

const BOTON_PELIGRO =
  "inline-flex min-h-12 touch-manipulation select-none items-center justify-center gap-2 rounded-[10px] bg-[#B3261E] px-5 text-[15px] font-semibold text-white transition duration-150 ease-out hover:bg-[#8C1D18] active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

type Props = {
  pieza: Pieza;
  codigo: string; // el del modelo
  esUltima: boolean; // es el único accesorio del modelo
  enWeb: boolean; // el modelo ya se ve en la web
  yaMarcado: boolean; // el modelo ya dice "no lleva equipamiento"
  alCerrar: () => void;
  alConfirmar: (marcarSinEquipamiento: boolean) => void;
};

// Pide confirmación antes de quitar un accesorio de un modelo
export default function DialogoQuitar({
  pieza,
  codigo,
  esUltima,
  enWeb,
  yaMarcado,
  alCerrar,
  alConfirmar,
}: Props) {
  const ventana = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialogo = ventana.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  // El aviso fuerte solo sale cuando el modelo se quedaría vacío y está en la web
  const avisoFuerte = esUltima && enWeb && !yaMarcado;

  function confirmar(marcar: boolean) {
    alConfirmar(marcar);
    ventana.current?.close();
  }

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
          {avisoFuerte
            ? `¿Quitar el último accesorio de ${codigo}?`
            : `¿Quitar ${pieza.nombre} de ${codigo}?`}
        </h2>

        <div className="flex flex-col gap-0.5 rounded-xl border border-guirose-espuma-fuerte bg-[#F4F8FC] px-4 py-3">
          <span className="text-[15px] font-semibold">{pieza.nombre}</span>
          <span className="text-[13px] text-[#4B5D70]">
            {pieza.erpId ? `Código ERP: ${pieza.erpId}` : "Sin código ERP"}
          </span>
        </div>

        {avisoFuerte ? (
          <p
            role="note"
            className="rounded-lg bg-[#FFF4DB] px-3 py-2.5 text-[14px] leading-snug text-[#5C3B00]"
          >
            <strong>{codigo} está en la web.</strong> Sin accesorios, su página
            de equipamiento quedaría vacía y en Modelos saldría como incompleto.
            Si de verdad no lleva ninguno, márcalo así y la web mostrará «Tu
            asesor confirma el equipamiento».
          </p>
        ) : (
          <p className="text-[15px] leading-normal">
            Deja de aparecer en <strong>{codigo}</strong>. El accesorio sigue en
            el catálogo y en los demás modelos. Queda registrado en el
            historial.
            {esUltima && !yaMarcado
              ? " Es el único accesorio de este modelo: antes de mostrarlo en la web tendrás que agregar otro o marcar «no lleva equipamiento»."
              : ""}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <button
            type="button"
            onClick={() => ventana.current?.close()}
            className={BOTON_SECUNDARIO}
          >
            Cancelar
          </button>
          {avisoFuerte ? (
            <>
              <button
                type="button"
                onClick={() => confirmar(false)}
                className={BOTON_SECUNDARIO}
              >
                Quitar sin marcar
              </button>
              <button
                type="button"
                onClick={() => confirmar(true)}
                className={BOTON_PRINCIPAL}
              >
                Quitar y marcar «no lleva equipamiento»
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => confirmar(false)}
              className={BOTON_PELIGRO}
            >
              Quitar
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}