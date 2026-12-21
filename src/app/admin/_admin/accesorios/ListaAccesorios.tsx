"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  agruparPorSistema,
  contarFiltros,
  filtrarAccesorios,
  type Familia,
  type FilaAccesorio,
  type Filtro,
} from "@/panel/accesorios";
import { useAccesorios } from "@/panel/useAccesorios";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "../precios/clases";
import { TablaAccesorios, TarjetasAccesorios } from "./FilaAccesorios";

const FILTROS: { clave: Filtro; texto: string }[] = [
  { clave: "todos", texto: "Todos" },
  { clave: "activos", texto: "Activos" },
  { clave: "archivados", texto: "Archivados" },
  { clave: "sinErp", texto: "Sin código ERP" },
  { clave: "sinUso", texto: "Sin uso" },
];

// Pantalla "Accesorios": pide los datos y decide si mostrar la espera, el error o la lista
export default function ListaAccesorios() {
  const { carga, recargar } = useAccesorios();

  if (carga.paso === "cargando")
    return (
      <p role="status" className="text-guirose-texto">
        Cargando accesorios…
      </p>
    );

  if (carga.paso === "error")
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-4">
        <h1 className="text-3xl leading-tight font-bold">Accesorios</h1>
        <p className="font-semibold text-[#B3261E]">{carga.mensaje}</p>
        <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
          Reintentar
        </button>
      </div>
    );

  return <Contenido filas={carga.filas} familias={carga.familias} />;
}

function Contenido({
  filas,
  familias,
}: {
  filas: FilaAccesorio[];
  familias: Familia[];
}) {
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [busqueda, setBusqueda] = useState("");

  const cuentas = useMemo(() => contarFiltros(filas), [filas]);
  const visibles = useMemo(
    () => filtrarAccesorios(filas, filtro, busqueda),
    [filas, filtro, busqueda],
  );
  const grupos = useMemo(
    () => agruparPorSistema(visibles, familias),
    [visibles, familias],
  );
  const hayFiltros = filtro !== "todos" || busqueda !== "";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex max-w-2xl flex-col gap-1.5">
          <h1 className="text-3xl leading-tight font-bold">Accesorios</h1>
          <p className="text-[15px] leading-normal text-[#3D4F63]">
            {cuentas.todos} accesorios en {familias.length} familias. Los
            cambios salen en la web en 5 a 15 minutos.
          </p>
        </div>
        <Link href="/admin/accesorio?nuevo=1" className={BOTON_PRINCIPAL}>
          Nuevo accesorio
        </Link>
      </header>

      <div className="flex flex-col gap-3">
        <div>
          <label htmlFor="buscar-accesorio" className="sr-only">
            Buscar accesorio
          </label>
          <input
            id="buscar-accesorio"
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, código ERP o familia"
            autoComplete="off"
            className="h-12 w-full max-w-sm rounded-[10px] border-[1.5px] border-[#B9D3EE] bg-white px-3.5 text-base text-guirose-marino outline-none transition-colors duration-150 placeholder:text-[#6B8299] focus:border-guirose-accion focus:ring-3 focus:ring-guirose-azul/25"
          />
        </div>
        <div
          role="group"
          aria-label="Filtrar accesorios"
          className="-mx-5 flex items-center gap-2 overflow-x-auto px-5 pb-0.5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
        >
          {FILTROS.map(({ clave, texto }) => {
            const activo = filtro === clave;
            return (
              <button
                key={clave}
                type="button"
                aria-pressed={activo}
                onClick={() => setFiltro(clave)}
                className={`inline-flex h-11 shrink-0 touch-manipulation select-none items-center gap-1.5 rounded-full border px-4 text-[14px] font-semibold whitespace-nowrap transition-colors duration-150 ease-out active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul md:h-10 ${
                  activo
                    ? "border-guirose-accion bg-guirose-accion text-white"
                    : "border-guirose-espuma-fuerte bg-white text-guirose-marino hover:bg-guirose-espuma"
                }`}
              >
                {texto}
                <span className="font-medium opacity-85">{cuentas[clave]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lo lee el lector de pantalla cada vez que cambia el filtro */}
      <p role="status" className="sr-only">
        {visibles.length === 1
          ? "1 accesorio"
          : `${visibles.length} accesorios`}
      </p>

      {grupos.length === 0 ? (
        <div className="flex max-w-xl flex-col items-start gap-3">
          <p className="text-guirose-texto">
            {hayFiltros
              ? "Ningún accesorio coincide con la búsqueda o el filtro."
              : "Todavía no hay accesorios en el catálogo."}
          </p>
          {hayFiltros && (
            <button
              type="button"
              onClick={() => {
                setFiltro("todos");
                setBusqueda("");
              }}
              className={BOTON_SECUNDARIO}
            >
              Quitar filtros
            </button>
          )}
        </div>
      ) : (
        grupos.map((g) => (
          <section
            key={g.clave}
            aria-labelledby={`grupo-${g.clave}`}
            className="flex flex-col gap-3"
          >
            <h2 id={`grupo-${g.clave}`} className="text-lg font-bold">
              {g.titulo}{" "}
              <span className="font-medium text-[#4B5D70]">
                ({g.filas.length})
              </span>
            </h2>
            <div className="hidden min-[1100px]:block">
              <TablaAccesorios titulo={g.titulo} filas={g.filas} />
            </div>
            <div className="min-[1100px]:hidden">
              <TarjetasAccesorios filas={g.filas} />
            </div>
          </section>
        ))
      )}
    </div>
  );
}