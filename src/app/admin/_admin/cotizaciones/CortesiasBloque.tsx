"use client";

import { useState } from "react";
import { mensajeDe } from "@/panel/acceso";
import {
  agregarCortesia,
  quitarCortesia,
  type CortesiaOfrecible,
  type Cortesias,
} from "@/panel/cortesias";
import { soles } from "@/panel/precios";
import { fechaHoraLima } from "@/panel/publicacion";
import { useCortesias } from "@/panel/useCortesias";
import { BOTON_FILA, BOTON_SECUNDARIO } from "../precios/clases";
import { Etiqueta } from "./etiquetas";

// El bloque "Cortesías del asesor" del detalle de una cotización
export default function CortesiasBloque({
  cotizacionId,
}: {
  cotizacionId: string;
}) {
  const { carga, recargar, refrescar } = useCortesias(cotizacionId);
  const [trabajando, setTrabajando] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ejecutar(clave: number, accion: () => Promise<void>) {
    setTrabajando(clave);
    setError(null);
    try {
      await accion();
    } catch (e) {
      setError(mensajeDe(e));
    }
    await refrescar();
    setTrabajando(null);
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-guirose-espuma-fuerte bg-white px-6 py-5">
      <h2 className="text-lg font-bold">Cortesías del asesor</h2>

      {carga.paso === "cargando" && (
        <p role="status" className="text-[14px] text-[#3D4F63]">
          Cargando…
        </p>
      )}

      {carga.paso === "error" && (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-[14px] font-semibold text-[#B3261E]">
            {carga.mensaje}
          </p>
          <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
            Reintentar
          </button>
        </div>
      )}

      {carga.paso === "listo" && (
        <Contenido
          c={carga.cortesias}
          trabajando={trabajando}
          agregar={(k) =>
            ejecutar(k.id, () => agregarCortesia(cotizacionId, k.id))
          }
          quitar={(id) => ejecutar(id, () => quitarCortesia(id))}
        />
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-[#F1B5B5] bg-[#FDECEC] px-4 py-3 text-[14px] font-medium text-[#7A1A12]"
        >
          {error}
        </p>
      )}
    </section>
  );
}

function Contenido({
  c,
  trabajando,
  agregar,
  quitar,
}: {
  c: Cortesias;
  trabajando: number | null;
  agregar: (k: CortesiaOfrecible) => void;
  quitar: (id: number) => void;
}) {
  const ocupado = trabajando !== null;
  const porcentaje =
    c.tope && c.tope > 0 ? Math.min(100, (c.usado / c.tope) * 100) : 0;

  return (
    <>
      <p className="text-[14px] leading-normal text-[#3D4F63]">
        En vez de rebajar el precio, el asesor puede ofrecer un kit o el envío
        sin costo. Entre todas no pueden pasar del 1.5 % del total. El cliente
        las ve en su PDF como «Sin costo», sin su valor.{" "}
      </p>

      {c.motivo ? (
        <p className="rounded-xl bg-[#FFF4DB] px-4 py-3 text-[14px] leading-normal text-[#7A4F00]">
          {c.motivo}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-[14px]">
            <span>
              Tope: <b className="tabular-nums">{soles(c.tope ?? 0)}</b>
            </span>
            <span>
              Usado: <b className="tabular-nums">{soles(c.usado)}</b>
            </span>
            <span>
              Disponible:{" "}
              <b className="tabular-nums">{soles(c.disponible ?? 0)}</b>
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Parte del tope que ya se usó"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(porcentaje)}
            className="h-2.5 overflow-hidden rounded-full bg-[#EEF3F8]"
          >
            <div
              className="h-full rounded-full bg-guirose-accion"
              style={{ width: `${porcentaje}%` }}
            />
          </div>
        </div>
      )}

      <h3 className="text-[15px] font-bold">Ya agregadas</h3>
      {c.agregadas.length === 0 ? (
        <p className="text-[14px] text-[#3D4F63]">Todavía no hay cortesías.</p>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-guirose-espuma-fuerte text-[14px] leading-snug">
          {c.agregadas.map((a) => (
            <li
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF3F8] px-3 py-2.5 last:border-b-0"
            >
              <span className="min-w-0">
                <span className="font-semibold">{a.nombre}</span>
                <span className="block text-[13px] text-[#4B5D70]">
                  {a.agregadaPor ? `${a.agregadaPor}, ` : ""}
                  {fechaHoraLima(a.agregadaEn)}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="font-semibold tabular-nums">
                  {soles(a.valor)}
                </span>
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => quitar(a.id)}
                  className={BOTON_FILA}
                >
                  {trabajando === a.id ? "Quitando…" : "Quitar"}
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <h3 className="text-[15px] font-bold">Se pueden ofrecer</h3>
      {c.ofrecibles.length === 0 ? (
        <p className="text-[14px] text-[#3D4F63]">
          No hay kits ni servicios activos para este motor. Se crean en «Kits y
          servicios».
        </p>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-guirose-espuma-fuerte text-[14px] leading-snug">
          {c.ofrecibles.map((o) => (
            <li
              key={o.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF3F8] px-3 py-2.5 last:border-b-0"
            >
              <span className="min-w-0">
                <span className="font-semibold">{o.nombre}</span>
                <span className="block text-[13px] text-[#4B5D70]">
                  {o.tipo === "kit" ? "Kit" : "Servicio"}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-3">
                {o.valor === null ? (
                  <Etiqueta tono="aviso">Falta precio</Etiqueta>
                ) : (
                  <span className="font-semibold tabular-nums">
                    {soles(o.valor)}
                  </span>
                )}
                {o.valor !== null && !o.cabe && !c.motivo && (
                  <Etiqueta tono="gris">No cabe en el tope</Etiqueta>
                )}
                <button
                  type="button"
                  disabled={ocupado || !o.cabe}
                  onClick={() => agregar(o)}
                  className={BOTON_FILA}
                >
                  {trabajando === o.id ? "Agregando…" : "Agregar"}
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}