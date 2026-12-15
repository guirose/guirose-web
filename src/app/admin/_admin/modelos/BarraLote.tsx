"use client";

import { useState } from "react";
import {
  OPCIONES_DISPONIBILIDAD,
  afectadas,
  cuantos,
  permitidas,
  type Accion,
  type Aviso,
  type Disponibilidad,
} from "@/panel/loteModelos";
import { etiquetaModelo, type FilaModelo } from "@/panel/modelos";

// En qué paso va la persona: viendo los botones, eligiendo la disponibilidad o leyendo la pregunta de confirmación
type Modo =
  | { paso: "botones" }
  | { paso: "disponibilidad" }
  | { paso: "confirmar"; accion: Accion };

const BOTON =
  "inline-flex min-h-12 touch-manipulation select-none items-center justify-center rounded-[9px] border border-[#3A5B7C] bg-[#0E3A63] px-4 text-[14px] leading-tight font-semibold text-white transition duration-150 ease-out hover:bg-[#164E80] active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-transparent disabled:text-[#8FA8C2] disabled:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7DB8F5]";
const BOTON_CLARO =
  "inline-flex min-h-12 touch-manipulation select-none items-center justify-center rounded-[9px] bg-white px-4 text-[14px] leading-tight font-semibold text-guirose-marino transition duration-150 ease-out hover:bg-guirose-espuma active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7DB8F5]";
const BOTON_TEXTO =
  "inline-flex min-h-11 touch-manipulation select-none items-center justify-center rounded-[9px] px-3 text-[14px] font-medium text-[#C8DCF0] transition duration-150 ease-out hover:text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7DB8F5] disabled:opacity-60";

// La pregunta que se hace antes de cambiar algo que los clientes ven
function preguntaDe(accion: Accion, elegidas: FilaModelo[]): string {
  const n = cuantos(elegidas.length);
  switch (accion.tipo) {
    case "mostrar":
      return `¿Mostrar ${n} en la web? Se publica solo en 5 a 15 minutos.`;
    case "quitarWeb":
      return `¿Quitar ${n} de la web? Los clientes dejarán de verlos en 5 a 15 minutos.`;
    case "archivar": {
      const enWeb = elegidas.filter((f) => f.estado === "web").length;
      const aviso =
        enWeb > 0
          ? ` ${enWeb === 1 ? "1 está" : `${enWeb} están`} en la web y saldrá de ella.`
          : "";
      return `¿Archivar ${n}?${aviso} Se pueden restaurar después como borrador.`;
    }
    case "disponibilidad": {
      const texto = OPCIONES_DISPONIBILIDAD.find(
        (o) => o.clave === accion.valor,
      )?.texto;
      const cambian = afectadas(elegidas, accion).length;
      if (cambian === 0) return `Todos ya están en «${texto}».`;
      const ya = elegidas.length - cambian;
      return `Se cambiará la disponibilidad a «${texto}» en ${cuantos(cambian)}${ya > 0 ? ` (${ya} ya ${ya === 1 ? "la tiene" : "la tienen"})` : ""}.`;
    }
    case "restaurar":
      return `¿Restaurar ${n} como borrador?`;
  }
}

type Props = {
  elegidas: FilaModelo[];
  ocupado: boolean;
  // Hace el cambio y espera a que termine
  alAplicar: (accion: Accion) => Promise<void>;
  alQuitarSeleccion: () => void;
};

export default function BarraLote({
  elegidas,
  ocupado,
  alAplicar,
  alQuitarSeleccion,
}: Props) {
  const [modo, setModo] = useState<Modo>({ paso: "botones" });
  const puede = permitidas(elegidas);

  async function aplicar(accion: Accion) {
    await alAplicar(accion);
    setModo({ paso: "botones" });
  }

  const primeras = elegidas.slice(0, 3).map(etiquetaModelo).join(", ");
  const resto = elegidas.length - 3;

  return (
    <div
      role="region"
      aria-label="Acciones para los modelos elegidos"
      className="flex flex-col gap-3 rounded-t-2xl bg-guirose-marino px-4 pt-3 pb-4 text-white md:rounded-xl md:pb-3"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] font-semibold">
          {elegidas.length === 1
            ? "1 seleccionado"
            : `${elegidas.length} seleccionados`}{" "}
          <span className="font-normal text-[#C8DCF0]">
            · {primeras}
            {resto > 0 ? ` y ${resto} más` : ""}
          </span>
        </p>
        <button
          type="button"
          onClick={alQuitarSeleccion}
          disabled={ocupado}
          className={BOTON_TEXTO}
        >
          Quitar selección
        </button>
      </div>

      {modo.paso === "botones" && (
        <>
          <div className="flex flex-wrap gap-2">
            {puede.disponibilidad && (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => setModo({ paso: "disponibilidad" })}
                className={BOTON}
              >
                Cambiar disponibilidad
              </button>
            )}
            {!elegidas.every((f) => f.estado !== "borrador") && (
              <button
                type="button"
                disabled={ocupado || !puede.mostrar}
                aria-describedby={puede.mostrar ? undefined : "motivo-mostrar"}
                onClick={() =>
                  setModo({ paso: "confirmar", accion: { tipo: "mostrar" } })
                }
                className={BOTON}
              >
                Mostrar en la web
              </button>
            )}
            {puede.quitarWeb && (
              <button
                type="button"
                disabled={ocupado}
                onClick={() =>
                  setModo({ paso: "confirmar", accion: { tipo: "quitarWeb" } })
                }
                className={BOTON}
              >
                Quitar de la web
              </button>
            )}
            {puede.archivar && (
              <button
                type="button"
                disabled={ocupado}
                onClick={() =>
                  setModo({ paso: "confirmar", accion: { tipo: "archivar" } })
                }
                className={BOTON}
              >
                Archivar
              </button>
            )}
            {puede.restaurar && (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => aplicar({ tipo: "restaurar" })}
                className={BOTON}
              >
                Restaurar
              </button>
            )}
          </div>
          {!puede.mostrar && puede.motivoMostrar && (
            <p
              id="motivo-mostrar"
              className="text-[13px] leading-snug text-[#C8DCF0]"
            >
              {puede.motivoMostrar}
            </p>
          )}
        </>
      )}

      {modo.paso === "disponibilidad" && (
        <div className="flex flex-col gap-2">
          <p className="text-[14px] text-[#C8DCF0]">
            Elige la nueva disponibilidad:
          </p>
          <div className="flex flex-wrap gap-2">
            {OPCIONES_DISPONIBILIDAD.map(({ clave, texto }) => (
              <button
                key={clave}
                type="button"
                onClick={() =>
                  setModo({
                    paso: "confirmar",
                    accion: {
                      tipo: "disponibilidad",
                      valor: clave as Disponibilidad,
                    },
                  })
                }
                className={BOTON}
              >
                {texto}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setModo({ paso: "botones" })}
              className={BOTON_TEXTO}
            >
              Volver
            </button>
          </div>
        </div>
      )}

      {modo.paso === "confirmar" && (
        <div className="flex flex-col gap-2.5">
          <p role="alert" className="text-[15px] leading-snug font-semibold">
            {preguntaDe(modo.accion, elegidas)}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={
                ocupado ||
                (modo.accion.tipo === "disponibilidad" &&
                  afectadas(elegidas, modo.accion).length === 0)
              }
              onClick={() => aplicar(modo.accion)}
              className={BOTON_CLARO}
            >
              {ocupado ? "Guardando…" : "Sí, hacerlo"}
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => setModo({ paso: "botones" })}
              className={BOTON_TEXTO}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// El resultado de lo que se hizo, con un botón para cerrarlo
export function AvisoResultado({
  aviso,
  alCerrar,
}: {
  aviso: Aviso;
  alCerrar: () => void;
}) {
  const ok = aviso.tipo === "ok";
  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-sm ${
        ok
          ? "border-[#BFE3CD] bg-[#E3F3EA] text-[#0B4D2D]"
          : "border-[#F2D49A] bg-[#FFF4DB] text-[#5C3B00]"
      }`}
    >
      <div className="flex flex-1 flex-col gap-1 text-[14px] leading-snug">
        {aviso.lineas.map((l) => (
          <p key={l}>{l}</p>
        ))}
      </div>
      <button
        type="button"
        onClick={alCerrar}
        className="inline-flex min-h-11 shrink-0 items-center px-2 text-[14px] font-semibold underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
      >
        Cerrar
      </button>
    </div>
  );
}