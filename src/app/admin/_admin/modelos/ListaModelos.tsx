"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { WarningIcon } from "@phosphor-icons/react/ssr";
import { mensajeDe } from "@/panel/acceso";
import {
  aplicarLote,
  avisoDeResultado,
  type Accion,
  type Aviso,
} from "@/panel/loteModelos";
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
import { usePublicacion } from "@/panel/usePublicacion";
import BarraLote, { AvisoResultado } from "./BarraLote";
import BarraPublicacion from "./BarraPublicacion";
import FiltrosModelos from "./FiltrosModelos";
import TablaModelos from "./TablaModelos";
import TarjetasModelos from "./TarjetasModelos";

const BOTON_SECUNDARIO =
  "inline-flex min-h-12 touch-manipulation select-none items-center justify-center rounded-[10px] border border-[#B9D3EE] bg-white px-5 text-[15px] font-semibold text-guirose-marino transition duration-150 ease-out hover:bg-guirose-espuma active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

// Pantalla "Modelos": pide los datos y decide si mostrar la espera, el error o la lista
export default function ListaModelos() {
  const { carga, recargar, refrescar } = useModelos();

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

  return <Contenido filas={carga.filas} refrescar={refrescar} />;
}

function Contenido({
  filas,
  refrescar,
}: {
  filas: FilaModelo[];
  refrescar: () => Promise<boolean>;
}) {
  const [pestana, setPestana] = useState<Pestana>("todos");
  const [falta, setFalta] = useState<Falta | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [seleccion, setSeleccion] = useState<Set<number>>(new Set());
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState<Aviso | null>(null);
  const publicacion = usePublicacion();

  // useMemo guarda el resultado y solo lo recalcula si cambian estos valores
  const cuentaPestanas = useMemo(() => contarPestanas(filas), [filas]);
  const cuentaFaltas = useMemo(() => contarFaltas(filas), [filas]);
  const aviso = useMemo(() => avisoIncompletos(filas), [filas]);
  const visibles = useMemo(
    () => filtrar(filas, pestana, falta, busqueda),
    [filas, pestana, falta, busqueda],
  );
  const grupos = useMemo(() => agruparPorTipo(visibles), [visibles]);
  // Solo cuentan los marcados que se ven: lo que un filtro esconde no se toca
  const elegidas = useMemo(
    () => visibles.filter((f) => seleccion.has(f.id)),
    [visibles, seleccion],
  );

  const hayFiltros = pestana !== "todos" || falta !== null || busqueda !== "";

  function alternar(id: number, marcada: boolean) {
    setSeleccion((antes) => {
      const nueva = new Set(antes);
      if (marcada) nueva.add(id);
      else nueva.delete(id);
      return nueva;
    });
  }

  function alternarVarias(ids: number[], marcada: boolean) {
    setSeleccion((antes) => {
      const nueva = new Set(antes);
      for (const id of ids) {
        if (marcada) nueva.add(id);
        else nueva.delete(id);
      }
      return nueva;
    });
  }

  // Hace el cambio, vuelve a leer la lista y deja marcados solo los que fallaron
  async function aplicar(accion: Accion) {
    const intentadas = elegidas;
    setOcupado(true);
    setResultado(null);
    try {
      const r = await aplicarLote(intentadas, accion);
      const actualizo = await refrescar();
      publicacion.recargar();
      setSeleccion(new Set([...r.conflictos, ...r.fallos.map((f) => f.id)]));
      setResultado(avisoDeResultado(accion, intentadas, r, !actualizo));
    } catch (e) {
      setResultado({ tipo: "aviso", lineas: [mensajeDe(e)] });
    } finally {
      setOcupado(false);
    }
  }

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
          Lo que marques En la web se publica solo en 5 a 15 minutos.
        </p>
      </header>

      <BarraPublicacion
        estado={publicacion.estado}
        alPublicar={publicacion.publicar}
        alReintentar={publicacion.reintentar}
      />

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
            <div className="hidden min-[1360px]:block">
              <TablaModelos
                titulo={g.titulo}
                filas={g.filas}
                seleccion={seleccion}
                alAlternar={alternar}
                alAlternarTodas={(m) =>
                  alternarVarias(
                    g.filas.map((f) => f.id),
                    m,
                  )
                }
              />
            </div>
            <div className="min-[1360px]:hidden">
              <TarjetasModelos
                filas={g.filas}
                seleccion={seleccion}
                alAlternar={alternar}
              />
            </div>
          </section>
        ))
      )}

      {(elegidas.length > 0 || resultado) && (
        <div className="sticky bottom-0 z-10 -mx-5 flex flex-col gap-2 md:mx-0">
          {resultado && (
            <div className="mx-5 md:mx-0">
              <AvisoResultado aviso={resultado} alCerrar={() => setResultado(null)} />
            </div>
          )}
          {elegidas.length > 0 && (
            <BarraLote
              elegidas={elegidas}
              ocupado={ocupado}
              alAplicar={aplicar}
              alQuitarSeleccion={() => setSeleccion(new Set())}
            />
          )}
        </div>
      )}
    </div>
  );
}