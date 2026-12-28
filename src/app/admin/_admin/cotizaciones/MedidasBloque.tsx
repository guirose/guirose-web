"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircleIcon,
  MinusIcon,
  PencilSimpleIcon,
  PlusIcon,
  WhatsappLogoIcon,
} from "@phosphor-icons/react/ssr";
import { CONSULTAR } from "@/cotizacion/seleccion";
import { mensajeDe } from "@/panel/acceso";
import type { Cotizacion } from "@/panel/cotizaciones";
import {
  contarExtensiones,
  estaPendiente,
  importeDe,
  type GrupoMedida,
  type Valor,
} from "@/panel/medidas";
import { soles } from "@/panel/precios";
import { fechaHoraLima } from "@/panel/publicacion";
import type { UsoMedidas } from "@/panel/useMedidas";
import {
  BOTON_FILA,
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
  CAMPO,
} from "../precios/clases";
import { Etiqueta } from "./etiquetas";

const MAXIMO_POR_LARGO = 9;

type Props = {
  c: Cotizacion;
  m: UsoMedidas;
  alGuardar: () => Promise<void>;
};

// El cuadro para confirmar las medidas que el cliente no sabía.
// Una cotización completa no tiene medidas por confirmar y no lo muestra
export default function MedidasBloque({ c, m, alGuardar }: Props) {
  const [editando, setEditando] = useState<boolean | null>(null);
  const [enfocar, setEnfocar] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seccion = useRef<HTMLElement>(null);
  const hayMedidas = (m.medidas?.grupos.length ?? 0) > 0;

  // desde la lista, «Confirmar» abre la cotización en esta parte
  useEffect(() => {
    if (hayMedidas && window.location.hash === "#medidas")
      seccion.current?.scrollIntoView();
  }, [hayMedidas]);

  if (m.error && !m.medidas)
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="text-[14px] font-semibold text-[#B3261E]">{m.error}</p>
        <button type="button" onClick={m.recargar} className={BOTON_SECUNDARIO}>
          Reintentar
        </button>
      </div>
    );
  if (!m.medidas || !hayMedidas) return null;

  const { grupos } = m.medidas;
  const valorDe = (g: GrupoMedida): Valor => m.cambios[g.grupo] ?? g.valor;
  const faltan = grupos.filter((g) => estaPendiente(valorDe(g))).length;
  const pendientes = grupos.filter((g) => g.pendiente).length;
  const abierto = editando ?? pendientes > 0;

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      await m.guardar();
      await alGuardar();
      setEditando(false);
      setGuardado(true);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setGuardando(false);
    }
  }

  function cambiar(grupo: string) {
    setEnfocar(grupo);
    setGuardado(false);
    setEditando(true);
  }

  function descartar() {
    m.descartar();
    setError(null);
    setEditando(null);
  }

  return (
    <section
      ref={seccion}
      id="medidas"
      aria-labelledby="titulo-medidas"
      className={`flex scroll-mt-6 flex-col gap-4 rounded-2xl border-2 bg-white px-5 py-5 sm:px-7 sm:py-6 ${
        pendientes > 0 ? "border-[#E9B949]" : "border-[#BFE3CF]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-medidas" className="text-xl font-bold">
          {pendientes > 0 ? "Medidas por confirmar" : "Medidas confirmadas"}
        </h2>
        <Etiqueta tono={faltan > 0 || m.hayCambios ? "aviso" : "ok"}>
          {faltan > 0
            ? faltan === 1
              ? "Falta 1"
              : `Faltan ${faltan}`
            : m.hayCambios
              ? "Listas para guardar"
              : "Todas confirmadas"}
        </Etiqueta>
      </div>

      {abierto ? (
        <>
          <p className="max-w-[760px] text-[15px] leading-normal text-[#3D4F63]">
            Conversa con el cliente y elige la medida que decidió. Si todavía no
            sabe una, déjala en «Por confirmar» y guarda las demás.
          </p>
          <div>
            {grupos.map((g) => (
              <Medida
                key={g.grupo}
                g={g}
                valor={valorDe(g)}
                enfocar={enfocar === g.grupo}
                bloqueado={guardando}
                poner={(v) => m.poner(g.grupo, v)}
              />
            ))}
          </div>
          <div className="flex flex-col gap-4 border-t border-guirose-espuma-fuerte pt-4 lg:flex-row lg:items-center lg:justify-between">
            <dl className="flex flex-wrap gap-x-9 gap-y-3">
              <Total
                texto={
                  c.precios?.parcial
                    ? "Total parcial de ahora"
                    : "Total de ahora"
                }
                valor={soles(c.precios?.total ?? 0)}
              />
              {m.hayCambios && (
                <Total
                  nuevo
                  texto="Total con estas medidas"
                  valor={
                    m.previa === null
                      ? "Calculando…"
                      : m.previa.total === null
                        ? "-"
                        : soles(m.previa.total)
                  }
                />
              )}
            </dl>
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              {(m.hayCambios || pendientes === 0) && (
                <button
                  type="button"
                  onClick={descartar}
                  disabled={guardando}
                  className={BOTON_SECUNDARIO}
                >
                  Descartar
                </button>
              )}
              <button
                type="button"
                onClick={guardar}
                disabled={guardando || !m.hayCambios}
                className={BOTON_PRINCIPAL}
              >
                {guardando ? "Guardando…" : "Guardar medidas"}
              </button>
            </div>
          </div>
          {(error ?? m.previa?.error) && (
            <p
              role="alert"
              className="rounded-xl border border-[#F1B5B5] bg-[#FDECEC] px-4 py-3 text-[14px] font-medium text-[#7A1A12]"
            >
              {error ?? m.previa?.error}
            </p>
          )}
        </>
      ) : (
        <>
          {guardado && (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-xl bg-[#E3F3EA] px-4 py-3.5 text-[15px] leading-normal text-[#0B4F30] sm:flex-row sm:items-center"
            >
              <CheckCircleIcon
                aria-hidden="true"
                className="hidden h-6 w-6 shrink-0 sm:block"
              />
              <p className="flex-1">
                <b>Medidas guardadas.</b> El total y el PDF ya están
                actualizados.
              </p>
              <a
                href={`https://wa.me/51${c.celular}`}
                target="_blank"
                rel="noopener noreferrer"
                className={BOTON_SECUNDARIO}
              >
                <WhatsappLogoIcon aria-hidden="true" className="h-5 w-5" />
                Escribir al cliente
              </a>
            </div>
          )}
          <ul>
            {grupos.map((g) => (
              <li
                key={g.grupo}
                className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-guirose-espuma-fuerte py-3.5 last:pb-0"
              >
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {g.nombre}: {g.pendiente ? "por confirmar" : g.texto}
                  </span>
                  <span className="block text-[14px] text-[#3D4F63]">
                    {g.cambio
                      ? `Antes: ${g.cambio.antes.toLowerCase()}. Cambio de ${g.cambio.por ?? "el equipo"}, ${fechaHoraLima(g.cambio.en)}`
                      : "El cliente todavía no decide"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => cambiar(g.grupo)}
                  className={`${BOTON_FILA} gap-2`}
                >
                  <PencilSimpleIcon aria-hidden="true" className="h-4 w-4" />
                  Cambiar
                  <span className="sr-only"> {g.nombre}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Total({
  texto,
  valor,
  nuevo = false,
}: {
  texto: string;
  valor: string;
  nuevo?: boolean;
}) {
  return (
    <div>
      <dt className="text-[14px] text-[#3D4F63]">{texto}</dt>
      <dd
        aria-live={nuevo ? "polite" : undefined}
        className={`text-[22px] leading-snug font-bold tabular-nums ${nuevo ? "text-[#0F6B40]" : ""}`}
      >
        {valor}
      </dd>
    </div>
  );
}

function Medida({
  g,
  valor,
  enfocar,
  bloqueado,
  poner,
}: {
  g: GrupoMedida;
  valor: Valor;
  enfocar: boolean;
  bloqueado: boolean;
  poner: (valor: Valor) => void;
}) {
  const [conLargos, setConLargos] = useState(false);
  const esExtension = g.grupo === "extension";
  const total = contarExtensiones(valor);
  const verLargos = esExtension && (conLargos || total > 0);
  const importe = importeDe(g, valor);
  const campo = `medida-${g.grupo}`;

  function elegir(texto: string) {
    if (!esExtension) return poner(texto);
    setConLargos(texto === "si");
    if (texto === "no") poner({});
    else if (texto === CONSULTAR || total === 0) poner(CONSULTAR);
  }

  function sumar(clave: string, cuanto: number) {
    const actual = typeof valor === "string" ? {} : valor;
    const cantidad = Math.min(
      MAXIMO_POR_LARGO,
      Math.max(0, (actual[clave] ?? 0) + cuanto),
    );
    const nuevo = { ...actual, [clave]: cantidad };
    setConLargos(true);
    poner(contarExtensiones(nuevo) > 0 ? nuevo : CONSULTAR);
  }

  const elegido = esExtension
    ? verLargos
      ? "si"
      : typeof valor === "string"
        ? CONSULTAR
        : "no"
    : String(valor);

  return (
    <div className="flex flex-col gap-3 border-t border-guirose-espuma-fuerte py-4">
      <div className="grid items-center gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1fr)_minmax(0,340px)_130px]">
        <label htmlFor={campo}>
          <span className="block font-semibold">{g.nombre}</span>
          <span className="block text-[14px] text-[#3D4F63]">
            {esExtension
              ? "Puede llevar varias, de distinto largo"
              : g.cantidad > 1
                ? `Lleva ${g.cantidad}, de la misma medida`
                : "Lleva 1"}
          </span>
        </label>
        <select
          id={campo}
          autoFocus={enfocar}
          value={elegido}
          disabled={bloqueado}
          onChange={(e) => elegir(e.target.value)}
          className={CAMPO}
        >
          <option value={CONSULTAR}>Por confirmar</option>
          {esExtension ? (
            <>
              <option value="no">No necesita</option>
              <option value="si">Sí necesita: elegir largos</option>
            </>
          ) : (
            <>
              {g.opcional && <option value="sin">No necesita</option>}
              {g.opciones.map((o) => (
                <option key={o.clave} value={o.clave}>
                  {o.texto}
                </option>
              ))}
            </>
          )}
        </select>
        <p className="font-semibold tabular-nums md:text-right">
          {estaPendiente(valor)
            ? ""
            : importe === null
              ? "Falta precio"
              : importe === 0
                ? "Sin costo"
                : soles(importe)}
        </p>
      </div>

      {verLargos && (
        <ul
          aria-label="Largo y cantidad de extensiones"
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6"
        >
          {g.opciones.map((o) => {
            const n = typeof valor === "string" ? 0 : (valor[o.clave] ?? 0);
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
      )}
    </div>
  );
}

const MAS_MENOS =
  "flex h-11 w-11 touch-manipulation items-center justify-center rounded-[10px] text-[18px] text-guirose-accion transition-colors duration-150 hover:bg-guirose-espuma-fuerte focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul disabled:text-[#9DB0C3] disabled:hover:bg-transparent";