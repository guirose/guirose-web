"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  contarPestanas,
  filtrarCotizaciones,
  resumir,
  textoMotor,
  type FilaCotizacion,
  type Pestana,
} from "@/panel/cotizaciones";
import { soles } from "@/panel/precios";
import { fechaHoraLima } from "@/panel/publicacion";
import { useCotizaciones } from "@/panel/useCotizaciones";
import { BOTON_FILA, BOTON_SECUNDARIO } from "../precios/clases";
import { Etiqueta, EtiquetaEstado, EtiquetaKommo } from "./etiquetas";

const POR_PAGINA = 25;

const PESTANAS: { clave: Pestana; texto: string }[] = [
  { clave: "todas", texto: "Todas" },
  { clave: "nuevas", texto: "Nuevas" },
  { clave: "empresa", texto: "A nombre de empresa" },
  { clave: "por-confirmar", texto: "Medidas por confirmar" },
  { clave: "kommo", texto: "Problema con Kommo" },
];

export default function PantallaCotizaciones() {
  const { carga, recargar } = useCotizaciones();

  if (carga.paso === "cargando")
    return (
      <p role="status" className="text-guirose-texto">
        Cargando cotizaciones…
      </p>
    );

  if (carga.paso === "error")
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-4">
        <h1 className="text-3xl leading-tight font-bold">Cotizaciones</h1>
        <p className="font-semibold text-[#B3261E]">{carga.mensaje}</p>
        <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
          Reintentar
        </button>
      </div>
    );

  return <Contenido filas={carga.filas} />;
}

function Contenido({ filas }: { filas: FilaCotizacion[] }) {
  const [pestana, setPestana] = useState<Pestana>("todas");
  const [busqueda, setBusqueda] = useState("");
  const [mostradas, setMostradas] = useState(POR_PAGINA);

  const cuenta = useMemo(() => contarPestanas(filas), [filas]);
  const resumen = useMemo(() => resumir(filas), [filas]);
  const visibles = useMemo(
    () => filtrarCotizaciones(filas, pestana, busqueda),
    [filas, pestana, busqueda],
  );
  const parte = visibles.slice(0, mostradas);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex max-w-2xl flex-col gap-1.5">
        <h1 className="text-3xl leading-tight font-bold">Cotizaciones</h1>
        <p className="text-[15px] leading-normal text-[#3D4F63]">
          Lo que piden los clientes desde la web, con lo que se les cotizó. Toca
          una fila para ver el detalle. Los datos personales son solo para
          atender la cotización.
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Dato valor={String(resumen.hoy)} texto="cotizaciones hoy" />
        <Dato valor={String(resumen.nuevas)} texto="nuevas, sin atender" />
        <Dato
          valor={soles(resumen.cotizado7)}
          texto="cotizado en los últimos 7 días"
        />
        <Dato
          valor={String(resumen.sinKommo)}
          texto="no llegaron a Kommo"
          alerta={resumen.sinKommo > 0}
        />
      </dl>

      <div className="flex flex-col gap-3">
        <div>
          <label htmlFor="buscar-cotizacion" className="sr-only">
            Buscar cotización
          </label>
          <input
            id="buscar-cotizacion"
            type="search"
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value);
              setMostradas(POR_PAGINA);
            }}
            placeholder="Buscar por código, nombre, celular o modelo"
            autoComplete="off"
            className="h-12 w-full max-w-md rounded-[10px] border-[1.5px] border-[#B9D3EE] bg-white px-3.5 text-base text-guirose-marino outline-none transition-colors duration-150 placeholder:text-[#6B8299] focus:border-guirose-accion focus:ring-3 focus:ring-guirose-azul/25"
          />
        </div>
        <div
          role="group"
          aria-label="Filtrar cotizaciones"
          className="-mx-5 flex items-center gap-2 overflow-x-auto px-5 pb-0.5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
        >
          {PESTANAS.map(({ clave, texto }) => (
            <button
              key={clave}
              type="button"
              aria-pressed={pestana === clave}
              onClick={() => {
                setPestana(clave);
                setMostradas(POR_PAGINA);
              }}
              className={`inline-flex h-11 shrink-0 touch-manipulation select-none items-center gap-1.5 rounded-full border px-4 text-[14px] font-semibold whitespace-nowrap transition-colors duration-150 ease-out active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul md:h-10 ${
                pestana === clave
                  ? "border-guirose-accion bg-guirose-accion text-white"
                  : "border-guirose-espuma-fuerte bg-white text-guirose-marino hover:bg-guirose-espuma"
              }`}
            >
              {texto}
              <span className="font-medium opacity-85">{cuenta[clave]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Lo lee el lector de pantalla cada vez que cambia el filtro */}
      <p role="status" className="sr-only">
        {visibles.length === 1
          ? "1 cotización"
          : `${visibles.length} cotizaciones`}
      </p>

      {visibles.length === 0 ? (
        <div className="flex max-w-xl flex-col items-start gap-3">
          <p className="text-guirose-texto">
            {filas.length === 0
              ? "Todavía no hay cotizaciones."
              : "Ninguna cotización coincide con la búsqueda o el filtro. Prueba con otro código o con el celular sin espacios."}
          </p>
          {filas.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setPestana("todas");
                setBusqueda("");
              }}
              className={BOTON_SECUNDARIO}
            >
              Quitar filtros
            </button>
          )}
        </div>
      ) : (
        <>
          <Tabla filas={parte} />
          <Tarjetas filas={parte} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-[#3D4F63]">
              Mostrando {parte.length} de {visibles.length}
            </p>
            {parte.length < visibles.length && (
              <button
                type="button"
                onClick={() => setMostradas((n) => n + POR_PAGINA)}
                className={BOTON_SECUNDARIO}
              >
                Mostrar las{" "}
                {Math.min(POR_PAGINA, visibles.length - parte.length)}{" "}
                siguientes
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Dato({
  valor,
  texto,
  alerta = false,
}: {
  valor: string;
  texto: string;
  alerta?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border px-4 py-3.5 ${
        alerta
          ? "border-[#F3B9A6] bg-[#FFF7F4]"
          : "border-guirose-espuma-fuerte bg-white"
      }`}
    >
      <dd className="text-2xl font-bold tabular-nums">{valor}</dd>
      <dt className="text-[13px] leading-snug text-[#3D4F63]">{texto}</dt>
    </div>
  );
}

function Total({ fila }: { fila: FilaCotizacion }) {
  if (fila.total === null)
    return <span className="text-[13px] text-[#4B5D70]">Sin precios</span>;
  return (
    <span className="tabular-nums">
      {soles(fila.total)}
      {fila.parcial && (
        <span className="block text-[12px] font-normal text-[#7A4F00]">
          Parcial
        </span>
      )}
    </span>
  );
}

function enlace(fila: FilaCotizacion) {
  return `/admin/cotizacion?id=${fila.id}`;
}

const ENLACE =
  "font-semibold text-guirose-accion tabular-nums hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

function Medidas({ fila }: { fila: FilaCotizacion }) {
  if (fila.porConfirmar)
    return (
      <span className="flex flex-wrap items-center gap-2">
        <Etiqueta tono="aviso">{fila.medidasFaltan} por confirmar</Etiqueta>
        {/* sin precios guardados no se pueden cambiar desde el panel */}
        {fila.total !== null && (
          <Link href={`${enlace(fila)}#medidas`} className={BOTON_FILA}>
            Confirmar
            <span className="sr-only"> las medidas de {fila.codigo}</span>
          </Link>
        )}
      </span>
    );
  if (fila.medidasCambio)
    return (
      <span>
        <Etiqueta tono="ok">Confirmadas</Etiqueta>
        <span className="mt-0.5 block text-[12px] text-[#3D4F63]">
          {fila.medidasCambio.por ?? "El equipo"},{" "}
          {fechaHoraLima(fila.medidasCambio.en)}
        </span>
      </span>
    );
  return <span className="text-[13px] text-[#4B5D70]">Completas</span>;
}

function Tabla({ filas }: { filas: FilaCotizacion[] }) {
  return (
    <div className="hidden overflow-hidden rounded-xl border border-guirose-espuma-fuerte bg-white xl:block">
      <table className="w-full border-collapse text-left text-[14px] leading-snug">
        <caption className="sr-only">Cotizaciones de clientes</caption>
        <thead>
          <tr className="bg-[#F5FAFF] text-[13px] text-[#3D4F63]">
            <th scope="col" className="px-3 py-2.5 font-semibold">
              Código
            </th>
            <th scope="col" className="px-3 py-2.5 font-semibold">
              Fecha
            </th>
            <th scope="col" className="px-3 py-2.5 font-semibold">
              Cliente
            </th>
            <th scope="col" className="px-3 py-2.5 font-semibold">
              Motor
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">
              Total
            </th>
            <th scope="col" className="px-3 py-2.5 font-semibold">
              Medidas
            </th>
            <th scope="col" className="px-3 py-2.5 font-semibold">
              Estado
            </th>
            <th scope="col" className="px-3 py-2.5 font-semibold">
              Kommo
            </th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr
              key={f.id}
              className={`border-t border-[#EEF3F8] ${
                f.kommoEstado === "error" ? "bg-[#FFF7F4]" : ""
              }`}
            >
              <th
                scope="row"
                className={`px-3 py-3 font-normal ${
                  f.estado === "nueva"
                    ? "border-l-4 border-l-guirose-accion"
                    : "border-l-4 border-l-transparent"
                }`}
              >
                <Link href={enlace(f)} className={ENLACE}>
                  {f.codigo}
                </Link>
              </th>
              <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                {fechaHoraLima(f.creadaEn)}
              </td>
              <td className="px-3 py-3">
                <span className="font-semibold">{f.empresa ?? f.cliente}</span>
                <span className="block text-[12px] text-[#3D4F63]">
                  {[f.empresa ? "Empresa" : null, f.celular, f.ciudad]
                    .filter(Boolean)
                    .join(" - ")}
                </span>
              </td>
              <td className="px-3 py-3">
                {f.modelo}
                <span className="block text-[12px] text-[#3D4F63]">
                  {textoMotor(f.tipoMotor)}
                </span>
              </td>
              <td className="px-3 py-3 text-right font-semibold">
                <Total fila={f} />
              </td>
              <td className="px-3 py-3">
                <Medidas fila={f} />
              </td>
              <td className="px-3 py-3">
                <EtiquetaEstado estado={f.estado} />
              </td>
              <td className="px-3 py-3">
                <EtiquetaKommo estado={f.kommoEstado} />
                <span className="block text-[12px] text-[#3D4F63]">
                  {f.kommoEstado === "enviado" && f.kommoLead
                    ? `Lead ${f.kommoLead}`
                    : f.kommoEstado === "error"
                      ? `Reintento ${f.kommoIntentos}`
                      : ""}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Tarjetas({ filas }: { filas: FilaCotizacion[] }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
      {filas.map((f) => (
        <li key={f.id}>
          <Link
            href={enlace(f)}
            className={`flex min-h-11 flex-col gap-1.5 rounded-[14px] border border-l-4 p-4 text-guirose-marino transition-colors duration-150 ease-out hover:bg-guirose-espuma focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul ${
              f.kommoEstado === "error"
                ? "border-[#F3B9A6] border-l-[#C2410C] bg-[#FFF7F4]"
                : f.estado === "nueva"
                  ? "border-guirose-espuma-fuerte border-l-guirose-accion bg-white"
                  : "border-guirose-espuma-fuerte border-l-transparent bg-white"
            }`}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="font-semibold text-guirose-accion tabular-nums">
                {f.codigo}
              </span>
              <span className="flex gap-1.5">
                {f.kommoEstado === "error" && <EtiquetaKommo estado="error" />}
                <EtiquetaEstado estado={f.estado} />
              </span>
            </span>
            <span className="font-semibold">{f.empresa ?? f.cliente}</span>
            <span className="text-[13px] text-[#3D4F63]">
              {[f.modelo, textoMotor(f.tipoMotor), f.ciudad]
                .filter(Boolean)
                .join(" - ")}
            </span>
            {f.porConfirmar && (
              <span>
                <Etiqueta tono="aviso">
                  {f.medidasFaltan === 1
                    ? "1 medida por confirmar"
                    : `${f.medidasFaltan} medidas por confirmar`}
                </Etiqueta>
              </span>
            )}
            <span className="flex items-center justify-between gap-2">
              <span className="font-semibold">
                <Total fila={f} />
              </span>
              <span className="text-[12px] text-[#3D4F63] tabular-nums">
                {fechaHoraLima(f.creadaEn)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}