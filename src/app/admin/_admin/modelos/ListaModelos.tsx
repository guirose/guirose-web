"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { WarningIcon } from "@phosphor-icons/react/ssr";
import {
  agruparPorTipo,
  avisoIncompletos,
  contarFaltas,
  contarPestanas,
  contarPotencias,
  filtrar,
  type Falta,
  type FilaModelo,
  type Pestana,
} from "@/panel/modelos";
import { useModelos } from "@/panel/useModelos";
import FiltrosModelos from "./FiltrosModelos";
import TablaModelos from "./TablaModelos";
import TarjetasModelos from "./TarjetasModelos";

const BOTON_SECUNDARIO =
  "inline-flex min-h-12 touch-manipulation select-none items-center justify-center rounded-[10px] border border-[#B9D3EE] bg-white px-5 text-[15px] font-semibold text-guirose-marino transition duration-150 ease-out hover:bg-guirose-espuma active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

// Pantalla "Modelos": pide los datos y decide si mostrar la espera, el error o la lista
export default function ListaModelos() {
  const { carga, recargar } = useModelos();

  if (carga.paso === "cargando")
    return (
      <p role="status" className="text-guirose-texto">
        Cargando modelos…
      </p>
    );

  if (carga.paso === "error")
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-4">
        <h1 className="text-3xl leading-tight font-bold">Modelos</h1>
        <p className="text-[#B3261E] font-semibold">{carga.mensaje}</p>
        <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
          Reintentar
        </button>
      </div>
    );

  return <Contenido filas={carga.filas} />;
}

function Contenido({ filas }: { filas: FilaModelo[] }) {
  const [pestana, setPestana] = useState<Pestana>("todos");
  const [falta, setFalta] = useState<Falta | null>(null);
  const [busqueda, setBusqueda] = useState("");

  // useMemo guarda el resultado y solo lo recalcula si cambian estos valores
  const cuentaPestanas = useMemo(() => contarPestanas(filas), [filas]);
  const cuentaFaltas = useMemo(() => contarFaltas(filas), [filas]);
  const aviso = useMemo(() => avisoIncompletos(filas), [filas]);
  const visibles = useMemo(
    () => filtrar(filas, pestana, falta, busqueda),
    [filas, pestana, falta, busqueda],
  );
  const grupos = useMemo(() => agruparPorTipo(visibles), [visibles]);

  const hayFiltros = pestana !== "todos" || falta !== null || busqueda !== "";
  function quitarFiltros() {
    setPestana("todos");
    setFalta(null);
    setBusqueda("");
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex max-w-2xl flex-col gap-1.5">
        <h1 className="text-3xl leading-tight font-bold">Modelos</h1>
        <p className="text-[15px] leading-normal text-[#3D4F63]">
          {cuentaPestanas.todos} modelos de {contarPotencias(filas)} potencias.
          Lo que marques «En la web» se publica solo en 5 a 15 minutos.
        </p>
      </header>

      {aviso && (
        <div
          role="status"
          className="flex flex-col gap-1 rounded-xl border border-[#F2D49A] bg-[#FFF4DB] px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3"
        >
          <div className="flex flex-1 items-start gap-2.5">
            <WarningIcon
              aria-hidden="true"
              weight="bold"
              className="mt-0.5 h-5 w-5 shrink-0 text-[#7A4F00]"
            />
            <p className="text-[14px] leading-normal text-[#5C3B00]">
              {aviso.texto} Siguen visibles para los clientes; complétalos
              cuando ventas tenga los datos.
            </p>
          </div>
          <Link
            href="/admin/revision"
            className="inline-flex min-h-11 items-center pl-7 text-[14px] font-semibold text-[#5C3B00] underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul sm:pl-0"
          >
            Ver en Revisión
          </Link>
        </div>
      )}

      <FiltrosModelos
        busqueda={busqueda}
        alBuscar={setBusqueda}
        pestana={pestana}
        alElegirPestana={setPestana}
        cuentaPestanas={cuentaPestanas}
        falta={falta}
        alElegirFalta={setFalta}
        cuentaFaltas={cuentaFaltas}
      />

      {/* Lo lee el lector de pantalla cada vez que cambia el filtro */}
      <p role="status" className="sr-only">
        {visibles.length === 1 ? "1 modelo" : `${visibles.length} modelos`}
      </p>

      {grupos.length === 0 ? (
        <div className="flex max-w-xl flex-col items-start gap-3">
          <p className="text-guirose-texto">
            {hayFiltros
              ? "Ningún modelo coincide con la búsqueda o los filtros."
              : "Todavía no hay modelos en el catálogo."}
          </p>
          {hayFiltros && (
            <button
              type="button"
              onClick={quitarFiltros}
              className={BOTON_SECUNDARIO}
            >
              Quitar filtros
            </button>
          )}
        </div>
      ) : (
        grupos.map((g) => (
          <section
            key={g.tipo}
            aria-labelledby={`grupo-${g.tipo}`}
            className="flex flex-col gap-3"
          >
            <h2 id={`grupo-${g.tipo}`} className="text-lg font-bold">
              {g.titulo}{" "}
              <span className="font-medium text-[#4B5D70]">
                ({g.filas.length})
              </span>
            </h2>
            {/* Pantalla ancha (desde 1360 px): tabla. Más angosta: tarjetas */}
            <div className="hidden min-[1360px]:block">
              <TablaModelos filas={g.filas} />
            </div>
            <div className="min-[1360px]:hidden">
              <TarjetasModelos filas={g.filas} />
            </div>
          </section>
        ))
      )}
    </div>
  );
}