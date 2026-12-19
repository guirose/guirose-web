"use client";

import { useState } from "react";
import { soles } from "@/panel/precios";
import { textoAplica, type FilaKit } from "@/panel/kits";
import { useKits } from "@/panel/useKits";
import {
  BOTON_FILA,
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
} from "../precios/clases";
import { Etiqueta } from "../cotizaciones/etiquetas";
import DialogoKit from "./DialogoKit";

// null = ventana cerrada, "nuevo" = crear, un número = editar ese kit
type Abierta = null | "nuevo" | number;

export default function PantallaKits() {
  const { carga, recargar, refrescar } = useKits();
  const [abierta, setAbierta] = useState<Abierta>(null);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex max-w-2xl flex-col gap-2">
          <h1 className="text-3xl leading-tight font-bold">Kits y servicios</h1>
          <p className="text-guirose-texto">
            Lo que el asesor puede ofrecer como cortesía en vez de una rebaja.
            El cliente no ve nada de esto.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAbierta("nuevo")}
          className={BOTON_PRINCIPAL}
        >
          Nuevo kit o servicio
        </button>
      </div>

      {carga.paso === "cargando" && (
        <p role="status" className="text-guirose-texto">
          Cargando los kits…
        </p>
      )}

      {carga.paso === "error" && (
        <div role="alert" className="flex max-w-xl flex-col items-start gap-3">
          <p className="font-semibold text-[#B3261E]">{carga.mensaje}</p>
          <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
            Reintentar
          </button>
        </div>
      )}

      {carga.paso === "listo" &&
        (carga.filas.length === 0 ? (
          <p className="text-guirose-texto">
            Todavía no hay kits ni servicios. Crea el primero con el botón de
            arriba.
          </p>
        ) : (
          <ul className="overflow-hidden rounded-2xl border border-guirose-espuma-fuerte bg-white">
            {carga.filas.map((f) => (
              <Fila key={f.id} f={f} editar={() => setAbierta(f.id)} />
            ))}
          </ul>
        ))}

      {abierta !== null && (
        <DialogoKit
          kitId={abierta === "nuevo" ? null : abierta}
          alCerrar={() => setAbierta(null)}
          alGuardar={refrescar}
        />
      )}
    </div>
  );
}

function Fila({ f, editar }: { f: FilaKit; editar: () => void }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF3F8] px-5 py-4 last:border-b-0">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[16px] font-bold">{f.nombre}</span>
          <Etiqueta tono={f.activo ? "ok" : "gris"}>
            {f.activo ? "Activo" : "Apagado"}
          </Etiqueta>
          {f.valor === null && <Etiqueta tono="aviso">Falta precio</Etiqueta>}
        </div>
        <p className="text-[14px] text-[#3D4F63]">
          {f.codigo}
          {" - "}
          {f.tipo === "kit"
            ? `Kit de ${f.piezas} ${f.piezas === 1 ? "pieza" : "piezas"}`
            : "Servicio"}
          {" - "}
          {textoAplica(f.tipoMotor, f.hp)}
        </p>
      </div>
      <div className="flex items-center gap-4">
        <span className="font-semibold tabular-nums">
          {f.valor === null ? "-" : soles(f.valor)}
        </span>
        <button type="button" onClick={editar} className={BOTON_FILA}>
          Editar
        </button>
      </div>
    </li>
  );
}