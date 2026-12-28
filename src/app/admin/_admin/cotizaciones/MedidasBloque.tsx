"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircleIcon,
  PencilSimpleIcon,
  WhatsappLogoIcon,
} from "@phosphor-icons/react/ssr";
import { fechaLarga } from "@/cotizacion/cotizacionPdf";
import { mensajeDe } from "@/panel/acceso";
import type { Cotizacion } from "@/panel/cotizaciones";
import {
  enFrase,
  esAgregado,
  estaPendiente,
  type GrupoMedida,
  type Valor,
} from "@/panel/medidas";
import { soles } from "@/panel/precios";
import { fechaHoraLima } from "@/panel/publicacion";
import type { UsoMedidas } from "@/panel/useMedidas";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "../precios/clases";
import { DescargarPdf } from "./BotonPdf";
import { Etiqueta } from "./etiquetas";
import FilaMedida from "./FilaMedida";

type Props = {
  c: Cotizacion;
  m: UsoMedidas;
  alGuardar: () => Promise<void>;
};

type Modo = "cerrado" | "pendientes" | "todo";

const BORDE = {
  aviso: "border-2 border-[#E9B949]",
  editando: "border-2 border-guirose-accion",
  cambiada: "border-2 border-[#BFE3CF]",
  normal: "border border-guirose-espuma-fuerte",
};

// El cuadro para confirmar o cambiar las medidas y los opcionales de una cotización
export default function MedidasBloque({ c, m, alGuardar }: Props) {
  const [elegido, setElegido] = useState<Modo | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [recien, setRecien] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seccion = useRef<HTMLElement>(null);
  const hayMedidas = (m.medidas?.grupos.length ?? 0) > 0;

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

  const { grupos, vencioEl } = m.medidas;
  const valorDe = (g: GrupoMedida): Valor => m.cambios[g.grupo] ?? g.valor;
  const pendientes = grupos.filter((g) => g.pendiente);
  const faltan = grupos.filter((g) => estaPendiente(valorDe(g))).length;
  const cambiada = grupos.some((g) => g.cambio !== null);
  const modo = elegido ?? (pendientes.length > 0 ? "pendientes" : "cerrado");
  const abierto = modo !== "cerrado";
  const filas = modo === "pendientes" ? pendientes : grupos;
  const sueltos = filas.filter(esAgregado);
  const conOpcionales = grupos.some((g) => g.opcional);

  const titulo =
    modo === "pendientes" || (!abierto && pendientes.length > 0)
      ? "Medidas por confirmar"
      : `${abierto ? "Cambiar medidas" : "Medidas"}${conOpcionales ? " y opcionales" : ""}`;
  const borde =
    modo === "todo"
      ? BORDE.editando
      : pendientes.length > 0
        ? BORDE.aviso
        : cambiada
          ? BORDE.cambiada
          : BORDE.normal;

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      await m.guardar();
      await alGuardar();
      setElegido("cerrado");
      setRecien(true);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setGuardando(false);
    }
  }

  function descartar() {
    m.descartar();
    setError(null);
    setElegido(null);
  }

  const fila = (g: GrupoMedida, i: number) => (
    <FilaMedida
      key={g.grupo}
      g={g}
      valor={valorDe(g)}
      enfocar={modo === "todo" && i === 0}
      bloqueado={guardando}
      poner={(v) => m.poner(g.grupo, v)}
    />
  );

  return (
    <section
      ref={seccion}
      id="medidas"
      aria-labelledby="titulo-medidas"
      className={`flex scroll-mt-6 flex-col gap-4 rounded-2xl bg-white px-5 py-5 sm:px-7 sm:py-6 ${borde}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-medidas" className="text-xl font-bold">
          {titulo}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {(faltan > 0 || modo === "pendientes") && (
            <Etiqueta tono="aviso">
              {faltan === 0
                ? "Listas para guardar"
                : faltan === 1
                  ? "Falta 1"
                  : `Faltan ${faltan}`}
            </Etiqueta>
          )}
          {modo !== "todo" &&
            (modo === "cerrado" || grupos.length > pendientes.length) && (
              <button
                type="button"
                onClick={() => {
                  setRecien(false);
                  setElegido("todo");
                }}
                disabled={guardando}
                className={BOTON_SECUNDARIO}
              >
                <PencilSimpleIcon aria-hidden="true" className="h-4 w-4" />
                {modo === "cerrado" ? "Cambiar" : "Cambiar otras"}
              </button>
            )}
        </div>
      </div>

      {abierto ? (
        <>
          <p className="max-w-[760px] text-[15px] leading-normal text-[#3D4F63]">
            {modo === "pendientes"
              ? "Conversa con el cliente y elige la medida que decidió. Si todavía no sabe una, déjala en «Por confirmar» y guarda las demás."
              : "Lo que cambies usa el precio de hoy. El motor y los accesorios obligatorios no se cambian aquí: si el cliente quiere otro motor, haz una cotización nueva."}
          </p>
          {vencioEl && (
            <p className="rounded-xl bg-[#FFF4DB] px-4 py-3 text-[15px] leading-normal text-[#5C3B00]">
              Esta cotización venció el {fechaLarga(vencioEl)}. Lo que no
              cambies conserva su precio de entonces: confírmalo antes de
              guardar.
            </p>
          )}
          <div>
            {filas.filter((g) => !esAgregado(g)).map(fila)}
            {sueltos.length > 0 && (
              <h3 className="pt-5 pb-2 text-[15px] font-semibold text-[#3D4F63]">
                Accesorios opcionales
              </h3>
            )}
            {sueltos.map((g, i) => fila(g, filas.length - sueltos.length + i))}
          </div>
          <div className="flex flex-col gap-4 border-t border-guirose-espuma-fuerte pt-4 lg:flex-row lg:items-center lg:justify-between">
            <Totales c={c} m={m} />
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              {(m.hayCambios || modo === "todo") && (
                <button
                  type="button"
                  onClick={descartar}
                  disabled={guardando}
                  className={BOTON_SECUNDARIO}
                >
                  {m.hayCambios ? "Descartar" : "Cancelar"}
                </button>
              )}
              <button
                type="button"
                onClick={guardar}
                disabled={guardando || !m.hayCambios}
                className={BOTON_PRINCIPAL}
              >
                {guardando ? "Guardando…" : "Guardar cambios"}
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
          {cambiada && <PdfNuevo c={c} recien={recien} />}
          <ul className="grid gap-x-10 md:grid-cols-2">
            {grupos.map((g) => (
              <li
                key={g.grupo}
                className="border-t border-guirose-espuma-fuerte py-3"
              >
                <span className="block font-semibold">
                  {g.nombre}: {enFrase(g.texto)}
                </span>
                <span
                  className={`block text-[14px] ${g.cambio ? "text-[#0B4F30]" : "text-[#3D4F63]"}`}
                >
                  {g.cambio
                    ? `Antes: ${enFrase(g.cambio.antes)}. Lo cambió ${g.cambio.por ?? "el equipo"} el ${fechaHoraLima(g.cambio.en)}`
                    : g.pendiente
                      ? "El cliente todavía no decide"
                      : "Lo eligió el cliente"}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

// El cliente se quedó con el PDF de antes: aquí se descarga el nuevo para enviárselo
function PdfNuevo({ c, recien }: { c: Cotizacion; recien: boolean }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-[#E3F3EA] px-4 py-3.5 text-[15px] leading-normal text-[#0B4F30] lg:flex-row lg:items-center">
      <CheckCircleIcon
        aria-hidden="true"
        className="hidden h-6 w-6 shrink-0 lg:block"
      />
      <p role={recien ? "status" : undefined} className="flex-1">
        <b>
          {recien ? "Cambios guardados." : "Esta cotización tiene cambios."}
        </b>{" "}
        Si el cliente tiene el PDF anterior, envíale el nuevo.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <DescargarPdf c={c} />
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
    </div>
  );
}

function Totales({ c, m }: { c: Cotizacion; m: UsoMedidas }) {
  const ahora = c.precios?.total ?? 0;
  const nuevo = m.previa?.total ?? null;
  const diferencia = nuevo === null ? 0 : nuevo - ahora;
  return (
    <dl className="flex flex-wrap items-end gap-x-9 gap-y-3">
      <div>
        <dt className="text-[14px] text-[#3D4F63]">
          {c.precios?.parcial ? "Total parcial de ahora" : "Total de ahora"}
        </dt>
        <dd className="text-[22px] leading-snug font-bold tabular-nums">
          {soles(ahora)}
        </dd>
      </div>
      {m.hayCambios && (
        <div>
          <dt className="text-[14px] text-[#3D4F63]">Total con los cambios</dt>
          <dd
            aria-live="polite"
            className="text-[22px] leading-snug font-bold text-[#0F6B40] tabular-nums"
          >
            {m.previa === null
              ? "Calculando…"
              : nuevo === null
                ? "-"
                : soles(nuevo)}
            {Math.abs(diferencia) >= 0.01 && (
              <span className="ml-3 text-[15px] font-semibold text-[#3D4F63]">
                {diferencia > 0 ? "Sube" : "Baja"} {soles(Math.abs(diferencia))}
              </span>
            )}
          </dd>
        </div>
      )}
    </dl>
  );
}