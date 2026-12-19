"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { mensajeDe } from "@/panel/acceso";
import {
  borradorDe,
  borradorVacio,
  cargarKit,
  guardarKit,
  hayErrores,
  piezaVacia,
  revisarKit,
  valorDelBorrador,
  type BorradorKit,
  type BorradorPieza,
  type ErroresKit,
  type Kit,
  type TipoMotorKit,
} from "@/panel/kits";
import { soles } from "@/panel/precios";
import {
  BOTON_FILA,
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
  CAMPO,
  VENTANA_ANCHA,
} from "../precios/clases";

type Props = {
  // Vacío = kit o servicio nuevo. con número = editar ese
  kitId: number | null;
  alCerrar: () => void;
  alGuardar: () => void;
};

// La ventana para crear o editar un kit o servicio
export default function DialogoKit({ kitId, alCerrar, alGuardar }: Props) {
  const ventana = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [kit, setKit] = useState<Kit | null>(null);
  const [borrador, setBorrador] = useState<BorradorKit | null>(
    kitId === null ? borradorVacio() : null,
  );
  const [errores, setErrores] = useState<ErroresKit>({ filas: {} });
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const dialogo = ventana.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  // Al editar, primero se trae el kit completo
  useEffect(() => {
    if (kitId === null) return;
    let vigente = true;
    cargarKit(kitId)
      .then((k) => {
        if (!vigente) return;
        setKit(k);
        setBorrador(borradorDe(k));
      })
      .catch((e) => vigente && setErrorGeneral(mensajeDe(e)));
    return () => {
      vigente = false;
    };
  }, [kitId]);

  function cambiar(parte: Partial<BorradorKit>) {
    setBorrador((b) => (b ? { ...b, ...parte } : b));
  }

  function cambiarPieza(clave: string, parte: Partial<BorradorPieza>) {
    setBorrador((b) =>
      b
        ? {
            ...b,
            piezas: b.piezas.map((p) =>
              p.clave === clave ? { ...p, ...parte } : p,
            ),
          }
        : b,
    );
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!borrador) return;
    const r = revisarKit(borrador);
    setErrores(r);
    if (hayErrores(r)) return;

    setEnviando(true);
    setErrorGeneral(null);
    try {
      await guardarKit(kitId, borrador, kit?.actualizadoEn ?? null);
      alGuardar();
      ventana.current?.close();
    } catch (err) {
      setErrorGeneral(mensajeDe(err));
      setEnviando(false);
    }
  }

  const valor = borrador ? valorDelBorrador(borrador) : null;
  const esServicio = borrador?.tipo === "servicio";

  return (
    <dialog
      ref={ventana}
      aria-labelledby={`${id}-titulo`}
      onClose={alCerrar}
      onCancel={(e) => enviando && e.preventDefault()}
      className={VENTANA_ANCHA}
    >
      <form
        onSubmit={guardar}
        noValidate
        className="flex flex-col gap-5 p-5 sm:p-6"
      >
        <h2
          id={`${id}-titulo`}
          className="text-[20px] leading-tight font-bold text-guirose-marino"
        >
          {kitId === null
            ? "Nuevo kit o servicio"
            : (kit?.nombre ?? "Editar kit o servicio")}
        </h2>

        {!borrador && !errorGeneral && (
          <p role="status" className="text-guirose-texto">
            Cargando…
          </p>
        )}

        {borrador && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo
                id={`${id}-codigo`}
                etiqueta="Código"
                error={errores.codigo}
              >
                <input
                  id={`${id}-codigo`}
                  type="text"
                  autoComplete="off"
                  value={borrador.codigo}
                  onChange={(e) => cambiar({ codigo: e.target.value })}
                  aria-invalid={!!errores.codigo}
                  className={`${CAMPO} uppercase`}
                />
              </Campo>
              <Campo
                id={`${id}-nombre`}
                etiqueta="Nombre"
                error={errores.nombre}
              >
                <input
                  id={`${id}-nombre`}
                  type="text"
                  autoComplete="off"
                  value={borrador.nombre}
                  onChange={(e) => cambiar({ nombre: e.target.value })}
                  aria-invalid={!!errores.nombre}
                  className={CAMPO}
                />
              </Campo>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-[14px] font-semibold">
                Qué es
              </legend>
              <div className="flex flex-wrap gap-3">
                {(["kit", "servicio"] as const).map((t) => (
                  <label
                    key={t}
                    className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px]"
                  >
                    <input
                      type="radio"
                      name={`${id}-tipo`}
                      checked={borrador.tipo === t}
                      disabled={kitId !== null}
                      onChange={() => cambiar({ tipo: t })}
                      className="size-5 accent-guirose-accion"
                    />
                    {t === "kit" ? "Kit de piezas" : "Servicio"}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <Campo id={`${id}-motor`} etiqueta="Para motores de">
                <select
                  id={`${id}-motor`}
                  value={borrador.tipoMotor}
                  onChange={(e) =>
                    cambiar({ tipoMotor: e.target.value as TipoMotorKit })
                  }
                  className={CAMPO}
                >
                  <option value="">Todos</option>
                  <option value="2-tiempos">2 tiempos</option>
                  <option value="4-tiempos">4 tiempos</option>
                </select>
              </Campo>
              <Campo
                id={`${id}-hp`}
                etiqueta="Potencia en HP (vacío = todas)"
                error={errores.hp}
              >
                <input
                  id={`${id}-hp`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={borrador.hp}
                  onChange={(e) => cambiar({ hp: e.target.value })}
                  aria-invalid={!!errores.hp}
                  className={`${CAMPO} max-w-40`}
                />
              </Campo>
            </div>

            {esServicio ? (
              <Campo
                id={`${id}-precio`}
                etiqueta="Precio del servicio en soles, con IGV"
                error={errores.precio}
              >
                <input
                  id={`${id}-precio`}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={borrador.precio}
                  onChange={(e) => cambiar({ precio: e.target.value })}
                  placeholder="0.00"
                  aria-invalid={!!errores.precio}
                  className={`${CAMPO} max-w-48`}
                />
              </Campo>
            ) : (
              <section className="flex flex-col gap-3">
                <h3 className="text-[15px] font-bold">Piezas del kit</h3>
                <ul className="flex flex-col gap-3">
                  {borrador.piezas.map((p, i) => (
                    <li
                      key={p.clave}
                      className="flex flex-col gap-2 rounded-xl border border-guirose-espuma-fuerte p-3"
                    >
                      <div className="grid gap-2 sm:grid-cols-[9rem_1fr]">
                        <input
                          type="text"
                          aria-label={`Código ERP de la pieza ${i + 1}`}
                          placeholder="Código ERP"
                          autoComplete="off"
                          value={p.erpId}
                          onChange={(e) =>
                            cambiarPieza(p.clave, { erpId: e.target.value })
                          }
                          className={CAMPO}
                        />
                        <input
                          type="text"
                          aria-label={`Descripción de la pieza ${i + 1}`}
                          placeholder="Descripción"
                          autoComplete="off"
                          value={p.descripcion}
                          onChange={(e) =>
                            cambiarPieza(p.clave, {
                              descripcion: e.target.value,
                            })
                          }
                          className={CAMPO}
                        />
                      </div>
                      <div className="flex flex-wrap items-end gap-3">
                        <label className="flex flex-col gap-1 text-[13px] font-semibold">
                          Cantidad
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={p.cantidad}
                            onChange={(e) =>
                              cambiarPieza(p.clave, {
                                cantidad: e.target.value,
                              })
                            }
                            className={`${CAMPO} w-24`}
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[13px] font-semibold">
                          Precio por unidad (S/)
                          <input
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            value={p.precio}
                            onChange={(e) =>
                              cambiarPieza(p.clave, { precio: e.target.value })
                            }
                            placeholder="0.00"
                            className={`${CAMPO} w-36`}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            cambiar({
                              piezas: borrador.piezas.filter(
                                (x) => x.clave !== p.clave,
                              ),
                            })
                          }
                          className={`${BOTON_FILA} ml-auto`}
                        >
                          Quitar pieza
                        </button>
                      </div>
                      {errores.filas[p.clave] && (
                        <p
                          role="alert"
                          className="text-[14px] font-medium text-[#B42318]"
                        >
                          {errores.filas[p.clave]}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
                {errores.piezas && (
                  <p
                    role="alert"
                    className="text-[14px] font-medium text-[#B42318]"
                  >
                    {errores.piezas}
                  </p>
                )}
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      cambiar({ piezas: [...borrador.piezas, piezaVacia()] })
                    }
                    className={BOTON_SECUNDARIO}
                  >
                    Agregar pieza
                  </button>
                </div>
                <p className="text-[13px] leading-normal text-[#4B5D70]">
                  El precio de cada pieza se escribe aquí. Más adelante saldrá
                  de un catálogo de repuestos y aceites.
                </p>
              </section>
            )}

            <div className="flex items-baseline justify-between gap-3 border-t border-guirose-espuma-fuerte pt-3">
              <span className="font-bold">Valor para el tope</span>
              <span className="text-xl font-bold tabular-nums">
                {valor === null ? "Falta precio" : soles(valor)}
              </span>
            </div>

            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[15px] leading-snug">
              <input
                type="checkbox"
                checked={borrador.activo}
                onChange={(e) => cambiar({ activo: e.target.checked })}
                className="mt-0.5 size-5 accent-guirose-accion"
              />
              <span>
                Activo: el asesor puede ofrecerlo.
                <span className="block text-[13px] text-[#4B5D70]">
                  Sin precio no se puede ofrecer aunque esté activo.
                </span>
              </span>
            </label>
          </>
        )}

        {errorGeneral && (
          <p
            role="alert"
            className="rounded-xl border border-[#F1B5B5] bg-[#FDECEC] px-4 py-3 text-[14px] font-medium text-[#7A1A12]"
          >
            {errorGeneral}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={() => ventana.current?.close()}
            disabled={enviando}
            className={BOTON_SECUNDARIO}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={enviando || !borrador}
            className={BOTON_PRINCIPAL}
          >
            {enviando ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function Campo({
  id,
  etiqueta,
  error,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] font-semibold">
        {etiqueta}
      </label>
      {children}
      {error && (
        <p role="alert" className="text-[14px] font-medium text-[#B42318]">
          {error}
        </p>
      )}
    </div>
  );
}