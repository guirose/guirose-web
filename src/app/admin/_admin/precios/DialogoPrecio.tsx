"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { mensajeDe } from "@/panel/acceso";
import {
  guardarPrecio,
  leerPrecio,
  leerStock,
  soles,
  type FilaPrecio,
} from "@/panel/precios";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, CAMPO, VENTANA } from "./clases";

type Props = {
  fila: FilaPrecio;
  alCerrar: () => void;
  alGuardar: (lote: number | null, cambio: boolean, precio: number) => void;
};

// La ventana "Poner precio" / "Cambiar precio" de un motor o accesorio
export default function DialogoPrecio({ fila, alCerrar, alGuardar }: Props) {
  const ventana = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [precio, setPrecio] = useState(
    fila.precio === null ? "" : fila.precio.toFixed(2),
  );
  const [stock, setStock] = useState(
    fila.stock === null ? "" : String(fila.stock),
  );
  const [errorPrecio, setErrorPrecio] = useState<string | null>(null);
  const [errorStock, setErrorStock] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const dialogo = ventana.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const p = leerPrecio(precio);
    const s = leerStock(stock);
    setErrorPrecio(
      p === null
        ? "Escribe un precio mayor que cero, con hasta 2 decimales. Por ejemplo: 2350.50"
        : null,
    );
    setErrorStock(
      s === "mal" ? "El stock es un número entero, desde 0." : null,
    );
    if (p === null || s === "mal") return;

    setEnviando(true);
    setErrorGeneral(null);
    try {
      const r = await guardarPrecio(fila, p, s);
      alGuardar(r.lote, r.cambio, p);
      ventana.current?.close();
    } catch (err) {
      setErrorGeneral(mensajeDe(err));
      setEnviando(false);
    }
  }

  return (
    <dialog
      ref={ventana}
      aria-labelledby={`${id}-titulo`}
      onClose={alCerrar}
      onCancel={(e) => enviando && e.preventDefault()}
      className={VENTANA}
    >
      <form
        onSubmit={guardar}
        noValidate
        className="flex flex-col gap-4 p-5 sm:p-6"
      >
        <div className="flex flex-col gap-1">
          <h2
            id={`${id}-titulo`}
            className="text-[20px] leading-tight font-bold text-guirose-marino"
          >
            {fila.precio === null ? "Poner precio" : "Cambiar precio"}
          </h2>
          <p className="text-[15px] leading-snug font-semibold">
            {fila.nombre}
          </p>
          <p className="text-[14px] text-[#4B5D70]">
            {fila.detalle}
            {" - "}
            {fila.erpId ? `Código ERP ${fila.erpId}` : "Sin código ERP"}
          </p>
          {fila.precio !== null && (
            <p className="text-[14px] text-[#4B5D70]">
              Precio actual:{" "}
              <span className="tabular-nums">{soles(fila.precio)}</span>
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-precio`} className="text-[14px] font-semibold">
            Precio en soles, con IGV
          </label>
          <input
            id={`${id}-precio`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={precio}
            onChange={(e) => setPrecio(e.target.value)}
            placeholder="0.00"
            aria-invalid={errorPrecio !== null}
            aria-describedby={errorPrecio ? `${id}-error-precio` : undefined}
            className={CAMPO}
          />
          {errorPrecio && (
            <p
              id={`${id}-error-precio`}
              className="text-[14px] font-medium text-[#B42318]"
            >
              {errorPrecio}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-stock`} className="text-[14px] font-semibold">
            Stock en unidades{" "}
            <span className="font-normal text-[#4B5D70]">(opcional)</span>
          </label>
          <input
            id={`${id}-stock`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            aria-invalid={errorStock !== null}
            aria-describedby={
              errorStock ? `${id}-error-stock` : `${id}-ayuda-stock`
            }
            className={`${CAMPO} max-w-40`}
          />
          {errorStock ? (
            <p
              id={`${id}-error-stock`}
              className="text-[14px] font-medium text-[#B42318]"
            >
              {errorStock}
            </p>
          ) : (
            <p id={`${id}-ayuda-stock`} className="text-[13px] text-[#4B5D70]">
              Si lo dejas vacío, el stock no cambia.
            </p>
          )}
        </div>

        {fila.erpId && (
          <p className="rounded-lg bg-guirose-espuma px-3 py-2.5 text-[14px] leading-normal">
            Este producto tiene código ERP: cuando se suba el Excel de precios,
            ese precio reemplazará al que pongas aquí.
          </p>
        )}

        {errorGeneral && (
          <p
            role="alert"
            className="rounded-lg bg-[#FDECEC] px-3 py-2.5 text-[14px] leading-normal font-medium text-[#7A1A12]"
          >
            {errorGeneral}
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
          <button type="submit" disabled={enviando} className={BOTON_PRINCIPAL}>
            {enviando ? "Guardando…" : "Guardar precio"}
          </button>
        </div>
      </form>
    </dialog>
  );
}