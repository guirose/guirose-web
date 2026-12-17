"use client";

import { useEffect, useId, useRef, useState } from "react";
import { mensajeDe } from "@/panel/acceso";
import { deshacerCarga, type Carga } from "@/panel/precios";
import { fechaHoraLima } from "@/panel/publicacion";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, VENTANA } from "./clases";

type Props = {
  carga: Carga;
  alCerrar: () => void;
  alDeshacer: (vueltos: number, omitidos: number) => void;
};

// Confirma antes de deshacer una carga de precios
export default function DialogoDeshacer({
  carga,
  alCerrar,
  alDeshacer,
}: Props) {
  const ventana = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialogo = ventana.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  async function confirmar() {
    setEnviando(true);
    setError(null);
    try {
      const r = await deshacerCarga(carga.id);
      alDeshacer(r.vueltos, r.omitidos);
      ventana.current?.close();
    } catch (e) {
      setError(mensajeDe(e));
      setEnviando(false);
    }
  }

  const cuantos =
    carga.guardados === 1
      ? "Su precio vuelve"
      : `Sus ${carga.guardados} precios vuelven`;

  return (
    <dialog
      ref={ventana}
      aria-labelledby={`${id}-titulo`}
      onClose={alCerrar}
      onCancel={(e) => enviando && e.preventDefault()}
      className={VENTANA}
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <h2
          id={`${id}-titulo`}
          className="text-[20px] leading-tight font-bold text-guirose-marino"
        >
          ¿Deshacer esta carga?
        </h2>
        <p className="text-[15px] leading-normal">
          «{carga.archivo ?? "Carga de precios"}», del{" "}
          {fechaHoraLima(carga.creadoEn)}. {cuantos} a como estaban antes. Si
          alguno se cambió después en otra carga, ese no se toca.
        </p>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-[#FDECEC] px-3 py-2.5 text-[14px] leading-normal font-medium text-[#7A1A12]"
          >
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={enviando}
            onClick={() => ventana.current?.close()}
            className={BOTON_SECUNDARIO}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={enviando}
            onClick={confirmar}
            className={BOTON_PRINCIPAL}
          >
            {enviando ? "Deshaciendo…" : "Deshacer carga"}
          </button>
        </div>
      </div>
    </dialog>
  );
}