"use client";

import { useState } from "react";
import { MinusIcon, PlusIcon } from "@phosphor-icons/react/ssr";
import { CONSULTAR } from "@/cotizacion/seleccion";
import {
  contarExtensiones,
  enFrase,
  esAgregado,
  estaPendiente,
  importeDe,
  sonIguales,
  type GrupoMedida,
  type Valor,
} from "@/panel/medidas";
import { soles } from "@/panel/precios";
import { CAMPO } from "../precios/clases";

const MAXIMO_POR_LARGO = 9;

type Props = {
  g: GrupoMedida;
  valor: Valor;
  enfocar: boolean;
  bloqueado: boolean;
  poner: (valor: Valor) => void;
};

function textoCantidad(g: GrupoMedida) {
  if (g.grupo === "extension") return "Puede llevar varias, de distinto largo";
  if (g.cantidad > 1)
    return esAgregado(g)
      ? `Lleva ${g.cantidad}`
      : `Lleva ${g.cantidad}, de la misma medida`;
  return g.opcional ? "Es opcional" : "Lleva 1";
}

function textoImporte(g: GrupoMedida, valor: Valor, cambio: boolean) {
  if (estaPendiente(valor)) return "";
  // lo que no cambia conserva el precio con que se cotizó
  const importe = cambio ? importeDe(g, valor) : g.importe;
  if (importe === null) return "Falta precio";
  return importe === 0 ? "" : soles(importe);
}

// Una medida o un accesorio opcional, con lo que se puede elegir
export default function FilaMedida(props: Props) {
  const { g, valor, enfocar, bloqueado, poner } = props;
  const [conLargos, setConLargos] = useState(false);
  const cambio = !sonIguales(g.valor, valor);
  const esExtension = g.grupo === "extension";
  const verLargos = esExtension && (conLargos || contarExtensiones(valor) > 0);
  const campo = `medida-${g.grupo}`;

  function elegirExtension(opcion: string) {
    setConLargos(opcion === "si");
    if (opcion === "no") poner({});
    // hasta elegir un largo cuenta como por confirmar
    else if (opcion === CONSULTAR || contarExtensiones(valor) === 0)
      poner(CONSULTAR);
  }

  return (
    <div
      className={`flex flex-col gap-3 border-t border-guirose-espuma-fuerte py-4 ${
        cambio ? "-mx-3.5 bg-[#EEF8F2] px-3.5" : ""
      }`}
    >
      <div className="grid items-center gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1fr)_minmax(0,340px)_130px]">
        <label htmlFor={campo}>
          <span className="block font-semibold">{g.nombre}</span>
          <span className="block text-[14px] text-[#3D4F63]">
            {textoCantidad(g)}
          </span>
          {cambio && (
            <span className="block text-[14px] font-medium text-[#0B4F30]">
              Antes: {enFrase(g.texto)}
            </span>
          )}
        </label>

        {esAgregado(g) ? (
          <label className="flex min-h-12 cursor-pointer items-center gap-3">
            <input
              id={campo}
              type="checkbox"
              autoFocus={enfocar}
              checked={valor === "si"}
              disabled={bloqueado}
              onChange={(e) => poner(e.target.checked ? "si" : "sin")}
              className="h-[22px] w-[22px] accent-guirose-accion"
            />
            Agregar
          </label>
        ) : esExtension ? (
          <select
            id={campo}
            autoFocus={enfocar}
            value={
              verLargos ? "si" : typeof valor === "string" ? CONSULTAR : "no"
            }
            disabled={bloqueado}
            onChange={(e) => elegirExtension(e.target.value)}
            className={CAMPO}
          >
            <option value={CONSULTAR}>Por confirmar</option>
            <option value="no">No necesita</option>
            <option value="si">Sí necesita: elegir largos</option>
          </select>
        ) : (
          <select
            id={campo}
            autoFocus={enfocar}
            value={String(valor)}
            disabled={bloqueado}
            onChange={(e) => poner(e.target.value)}
            className={CAMPO}
          >
            <option value={CONSULTAR}>Por confirmar</option>
            {g.opcional && <option value="sin">No necesita</option>}
            {yaNoSeOfrece(g) && (
              <option value={String(g.valor)}>
                {g.texto} (ya no se ofrece)
              </option>
            )}
            {g.opciones.map((o) => (
              <option key={o.clave} value={o.clave}>
                {o.texto}
              </option>
            ))}
          </select>
        )}

        <p className="font-semibold tabular-nums md:text-right">
          {textoImporte(g, valor, cambio)}
        </p>
      </div>

      {verLargos && (
        <Largos
          g={g}
          valor={valor}
          bloqueado={bloqueado}
          poner={(nuevo) => {
            setConLargos(true);
            poner(contarExtensiones(nuevo) > 0 ? nuevo : CONSULTAR);
          }}
        />
      )}
    </div>
  );
}

// lo que eligió el cliente se archivó después: se muestra para no perderlo
function yaNoSeOfrece(g: GrupoMedida) {
  return (
    typeof g.valor === "string" &&
    ![CONSULTAR, "sin"].includes(g.valor) &&
    !g.opciones.some((o) => o.clave === g.valor)
  );
}

// Cuántas extensiones de cada largo
function Largos({
  g,
  valor,
  bloqueado,
  poner,
}: {
  g: GrupoMedida;
  valor: Valor;
  bloqueado: boolean;
  poner: (valor: Record<string, number>) => void;
}) {
  // solo los largos que se ofrecen hoy
  const cantidades = Object.fromEntries(
    g.opciones.map((o) => [
      o.clave,
      typeof valor === "string" ? 0 : (valor[o.clave] ?? 0),
    ]),
  );
  const sumar = (clave: string, cuanto: number) =>
    poner({ ...cantidades, [clave]: cantidades[clave] + cuanto });

  return (
    <ul
      aria-label="Largo y cantidad de extensiones"
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6"
    >
      {g.opciones.map((o) => {
        const n = cantidades[o.clave];
        return (
          <li
            key={o.clave}
            className={`flex flex-col items-center gap-1 rounded-xl border px-1.5 pt-2.5 pb-1.5 font-semibold transition-colors duration-150 ${
              n > 0
                ? "border-guirose-accion bg-guirose-espuma"
                : "border-guirose-espuma-fuerte bg-[#F9FBFD]"
            }`}
          >
            {o.texto}
            <span className="flex items-center">
              <button
                type="button"
                aria-label={`Quitar una de ${o.texto}`}
                disabled={bloqueado || n === 0}
                onClick={() => sumar(o.clave, -1)}
                className={MAS_MENOS}
              >
                <MinusIcon aria-hidden="true" weight="bold" />
              </button>
              <output className="min-w-6 text-center text-[17px] tabular-nums">
                {n}
              </output>
              <button
                type="button"
                aria-label={`Agregar una de ${o.texto}`}
                disabled={bloqueado || n === MAXIMO_POR_LARGO}
                onClick={() => sumar(o.clave, 1)}
                className={MAS_MENOS}
              >
                <PlusIcon aria-hidden="true" weight="bold" />
              </button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const MAS_MENOS =
  "flex h-11 w-11 touch-manipulation items-center justify-center rounded-[10px] text-[18px] text-guirose-accion transition-colors duration-150 hover:bg-guirose-espuma-fuerte focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul disabled:text-[#9DB0C3] disabled:hover:bg-transparent";