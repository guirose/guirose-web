"use client";

import { useMemo, useRef, useState } from "react";
import { WarningIcon } from "@phosphor-icons/react/ssr";
import { mensajeDe } from "@/panel/acceso";
import {
  armarVista,
  leerArchivo,
  type VistaPrevia,
} from "@/panel/excelPrecios";
import {
  contarPestanas,
  filtrarPrecios,
  soles,
  TEXTO_ORIGEN,
  type Carga,
  type FilaPrecio,
  type Origen,
  type Pestana,
} from "@/panel/precios";
import { fechaHoraLima } from "@/panel/publicacion";
import { usePrecios } from "@/panel/usePrecios";
import { CodigoErp } from "../modelos/piezas";
import { BOTON_FILA, BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "./clases";
import DialogoDeshacer from "./DialogoDeshacer";
import DialogoExcel from "./DialogoExcel";
import DialogoPrecio from "./DialogoPrecio";

export default function PantallaPrecios() {
  const { carga, recargar, refrescar } = usePrecios();

  if (carga.paso === "cargando")
    return (
      <p role="status" className="text-guirose-texto">
        Cargando precios…
      </p>
    );

  if (carga.paso === "error")
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-4">
        <h1 className="text-3xl leading-tight font-bold">Precios y stock</h1>
        <p className="font-semibold text-[#B3261E]">{carga.mensaje}</p>
        <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
          Reintentar
        </button>
      </div>
    );

  return (
    <Contenido
      filas={carga.filas}
      cargas={carga.cargas}
      refrescar={refrescar}
    />
  );
}

type Aviso = { tipo: "ok" | "error"; texto: string; lote: number | null };

const PESTANAS: { clave: Pestana; texto: string }[] = [
  { clave: "todos", texto: "Todos" },
  { clave: "motores", texto: "Motores" },
  { clave: "accesorios", texto: "Accesorios" },
  { clave: "sin-precio", texto: "Sin precio" },
  { clave: "sin-erp", texto: "Sin código ERP" },
  { clave: "a-mano", texto: "Precio a mano" },
];

function Contenido({
  filas,
  cargas,
  refrescar,
}: {
  filas: FilaPrecio[];
  cargas: Carga[];
  refrescar: () => Promise<boolean>;
}) {
  const [pestana, setPestana] = useState<Pestana>("todos");
  const [busqueda, setBusqueda] = useState("");
  const [editando, setEditando] = useState<FilaPrecio | null>(null);
  const [deshaciendo, setDeshaciendo] = useState<Carga | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  const [excel, setExcel] = useState<{
    vista: VistaPrevia;
    nombre: string;
  } | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const selectorArchivo = useRef<HTMLInputElement>(null);

  const cuenta = useMemo(() => contarPestanas(filas), [filas]);
  const visibles = useMemo(
    () => filtrarPrecios(filas, pestana, busqueda),
    [filas, pestana, busqueda],
  );
  const motores = visibles.filter((f) => f.tipo === "modelo");
  const accesorios = visibles.filter((f) => f.tipo === "accesorio");

  async function trasGuardar(
    lote: number | null,
    cambio: boolean,
    fila: FilaPrecio,
    precio: number,
  ) {
    const ok = await refrescar();
    setAviso(
      cambio
        ? {
            tipo: "ok",
            texto: `Precio guardado: ${fila.nombre} ahora cuesta ${soles(precio)}.${
              ok ? "" : " No se pudo actualizar la lista; recarga la página."
            }`,
            lote,
          }
        : {
            tipo: "ok",
            texto: `No cambió nada: ${fila.nombre} ya tenía ese precio y stock.`,
            lote: null,
          },
    );
  }

  async function trasDeshacer(vueltos: number, omitidos: number) {
    await refrescar();
    const texto =
      (vueltos === 1
        ? "Se devolvió 1 precio"
        : `Se devolvieron ${vueltos} precios`) +
      " a como estaban." +
      (omitidos > 0
        ? ` ${omitidos === 1 ? "1 no se tocó" : `${omitidos} no se tocaron`} porque se cambió después.`
        : "");
    setAviso({ tipo: "ok", texto, lote: null });
  }

  async function alElegirArchivo(archivo: File | undefined) {
    if (!archivo) return;
    setLeyendo(true);
    setAviso(null);
    try {
      const datos = await leerArchivo(archivo);
      setExcel({ vista: armarVista(datos, filas), nombre: archivo.name });
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeDe(e), lote: null });
    } finally {
      setLeyendo(false);
    }
  }

  async function trasCargarExcel(lote: number | null, guardados: number) {
    const ok = await refrescar();
    setAviso({
      tipo: "ok",
      texto:
        `Carga guardada: ${guardados === 1 ? "1 producto actualizado" : `${guardados} productos actualizados`} desde el Excel.` +
        (ok ? "" : " No se pudo actualizar la lista; recarga la página."),
      lote,
    });
  }

  const cargaDelAviso = aviso?.lote
    ? cargas.find((c) => c.id === aviso.lote)
    : undefined;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex max-w-2xl flex-col gap-1.5">
        <h1 className="text-3xl leading-tight font-bold">Precios y stock</h1>
        <p className="text-[15px] leading-normal text-[#3D4F63]">
          Precios en soles con IGV. Se usan al calcular cada cotización y el
          cliente los ve solo en el PDF. Un cambio vale desde que lo guardas: no
          espera la publicación de la web.
        </p>
      </header>

      <div className="flex flex-col items-start gap-2">
        <input
          ref={selectorArchivo}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          aria-label="Elegir el Excel de precios"
          tabIndex={-1}
          className="hidden"
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            // Se vacía para poder elegir otra vez el mismo archivo
            e.target.value = "";
            void alElegirArchivo(archivo);
          }}
        />
        <button
          type="button"
          disabled={leyendo}
          onClick={() => selectorArchivo.current?.click()}
          className={BOTON_PRINCIPAL}
        >
          {leyendo ? "Leyendo el archivo…" : "Cargar Excel de precios"}
        </button>
        <p className="max-w-2xl text-[13px] leading-normal text-[#4B5D70]">
          Se lee la primera hoja del archivo del ERP, en tu navegador. Antes de
          guardar verás qué cambia.
        </p>
      </div>

      <FranjaCargas cargas={cargas} alDeshacer={setDeshaciendo} />

      {aviso && (
        <div
          role="status"
          className={`flex flex-col gap-3 rounded-xl border px-4 py-3.5 sm:flex-row sm:items-center ${
            aviso.tipo === "ok"
              ? "border-[#BFE3CF] bg-[#EEF8F2] text-[#0B4F30]"
              : "border-[#F1B5B5] bg-[#FDECEC] text-[#7A1A12]"
          }`}
        >
          <p className="flex-1 text-[14px] leading-normal font-medium">
            {aviso.texto}
          </p>
          {cargaDelAviso && !cargaDelAviso.deshechoEn && (
            <button
              type="button"
              onClick={() => setDeshaciendo(cargaDelAviso)}
              className={BOTON_FILA}
            >
              Deshacer
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3">
        <div>
          <label htmlFor="buscar-precio" className="sr-only">
            Buscar producto
          </label>
          <input
            id="buscar-precio"
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o código ERP"
            autoComplete="off"
            className="h-12 w-full max-w-sm rounded-[10px] border-[1.5px] border-[#B9D3EE] bg-white px-3.5 text-base text-guirose-marino outline-none transition-colors duration-150 placeholder:text-[#6B8299] focus:border-guirose-accion focus:ring-3 focus:ring-guirose-azul/25"
          />
        </div>
        <div
          role="group"
          aria-label="Filtrar precios"
          className="-mx-5 flex items-center gap-2 overflow-x-auto px-5 pb-0.5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
        >
          {PESTANAS.map(({ clave, texto }) => (
            <button
              key={clave}
              type="button"
              aria-pressed={pestana === clave}
              onClick={() => setPestana(clave)}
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
        {visibles.length === 1 ? "1 producto" : `${visibles.length} productos`}
      </p>

      {visibles.length === 0 ? (
        <div className="flex max-w-xl flex-col items-start gap-3">
          <p className="text-guirose-texto">
            Ningún producto coincide con la búsqueda o el filtro.
          </p>
          <button
            type="button"
            onClick={() => {
              setPestana("todos");
              setBusqueda("");
            }}
            className={BOTON_SECUNDARIO}
          >
            Quitar filtros
          </button>
        </div>
      ) : (
        <>
          <Grupo titulo="Motores" filas={motores} alEditar={setEditando} />
          <Grupo
            titulo="Accesorios"
            filas={accesorios}
            alEditar={setEditando}
          />
        </>
      )}

      {editando && (
        <DialogoPrecio
          key={`${editando.tipo}-${editando.id}`}
          fila={editando}
          alCerrar={() => setEditando(null)}
          alGuardar={(lote, cambio, precio) =>
            trasGuardar(lote, cambio, editando, precio)
          }
        />
      )}
      {excel && (
        <DialogoExcel
          vista={excel.vista}
          nombreArchivo={excel.nombre}
          alCerrar={() => setExcel(null)}
          alGuardar={trasCargarExcel}
        />
      )}
      {deshaciendo && (
        <DialogoDeshacer
          carga={deshaciendo}
          alCerrar={() => setDeshaciendo(null)}
          alDeshacer={trasDeshacer}
        />
      )}
    </div>
  );
}

function FranjaCargas({
  cargas,
  alDeshacer,
}: {
  cargas: Carga[];
  alDeshacer: (c: Carga) => void;
}) {
  const ultima = cargas[0];
  if (!ultima)
    return (
      <p className="rounded-xl border border-[#F2D49A] bg-[#FFF4DB] px-4 py-3.5 text-[14px] text-[#5C3B00]">
        Todavía no se cargó ningún precio.
      </p>
    );

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-guirose-espuma-fuerte bg-white px-4 py-3.5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <p className="flex-1 text-[14px] leading-normal text-[#3D4F63]">
          <span className="font-semibold text-guirose-marino">
            Última carga:
          </span>{" "}
          {describir(ultima)}
        </p>
        {!ultima.deshechoEn && (
          <button
            type="button"
            onClick={() => alDeshacer(ultima)}
            className={BOTON_FILA}
          >
            Deshacer esta carga
          </button>
        )}
      </div>
      {cargas.length > 1 && (
        <details className="group">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-[14px] font-semibold text-guirose-accion focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul">
            Ver las cargas anteriores
          </summary>
          <ul className="mt-1 flex flex-col divide-y divide-[#EDF3F9]">
            {cargas.slice(1).map((c) => (
              <li
                key={c.id}
                className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center"
              >
                <p className="flex-1 text-[14px] leading-normal text-[#3D4F63]">
                  {describir(c)}
                </p>
                {!c.deshechoEn && (
                  <button
                    type="button"
                    onClick={() => alDeshacer(c)}
                    className={BOTON_FILA}
                  >
                    Deshacer
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function describir(c: Carga): string {
  const partes = [
    fechaHoraLima(c.creadoEn),
    c.archivo ?? TEXTO_ORIGEN[c.origen],
    c.guardados === 1 ? "1 precio" : `${c.guardados} precios`,
  ];
  if (c.creadoPor) partes.push(`por ${c.creadoPor}`);
  if (c.deshechoEn) partes.push("deshecha");
  return partes.join(" - ");
}

const ESTILO_ORIGEN: Record<Origen, string> = {
  prueba: "bg-[#FFF4DB] text-[#7A4F00]",
  manual: "bg-guirose-espuma text-[#0B4F8A]",
  excel: "bg-[#EEF2F6] text-[#3D4F63]",
  erp: "bg-[#EEF2F6] text-[#3D4F63]",
};

function EtiquetaOrigen({ origen }: { origen: Origen | null }) {
  if (!origen) return <span className="text-[13px] text-[#4B5D70]">-</span>;
  return (
    <span
      className={`inline-flex h-[26px] items-center rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap ${ESTILO_ORIGEN[origen]}`}
    >
      {TEXTO_ORIGEN[origen]}
    </span>
  );
}

function Precio({ valor }: { valor: number | null }) {
  return valor === null ? (
    <span className="inline-flex items-center gap-1 font-semibold text-[#A3360B]">
      <WarningIcon aria-hidden="true" weight="bold" className="h-4 w-4" />
      Sin precio
    </span>
  ) : (
    <span className="font-semibold tabular-nums">{soles(valor)}</span>
  );
}

function Grupo({
  titulo,
  filas,
  alEditar,
}: {
  titulo: string;
  filas: FilaPrecio[];
  alEditar: (f: FilaPrecio) => void;
}) {
  if (filas.length === 0) return null;
  const idTitulo = `grupo-precios-${titulo.toLowerCase()}`;
  return (
    <section aria-labelledby={idTitulo} className="flex flex-col gap-3">
      <h2 id={idTitulo} className="text-lg font-bold">
        {titulo}{" "}
        <span className="font-medium text-[#4B5D70]">({filas.length})</span>
      </h2>

      <div className="hidden overflow-x-auto rounded-[14px] border border-guirose-espuma-fuerte bg-white lg:block">
        <table className="w-full min-w-[960px] border-collapse text-left">
          <thead>
            <tr className="bg-[#F4F8FC]">
              {[
                "Producto",
                "Código ERP",
                "Precio (S/ con IGV)",
                "Stock",
                "Origen",
                "Actualizado",
                "",
              ].map((texto, i) => (
                <th
                  key={i}
                  scope="col"
                  className={`border-b border-guirose-espuma-fuerte px-3.5 py-3 text-[13px] font-semibold text-[#3D4F63] ${
                    i === 2 || i === 3 ? "text-right" : ""
                  }`}
                >
                  {texto || <span className="sr-only">Acción</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr
                key={`${f.tipo}-${f.id}`}
                className="border-b border-[#EDF3F9] last:border-b-0 hover:bg-[#F8FBFE]"
              >
                <th scope="row" className="px-3.5 py-3 text-left font-normal">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[15px] font-bold">{f.nombre}</span>
                    <span className="text-[13px] text-[#4B5D70]">
                      {f.detalle}
                    </span>
                  </div>
                </th>
                <td className="px-3.5 py-3 text-[14px]">
                  <CodigoErp valor={f.erpId} />
                </td>
                <td className="px-3.5 py-3 text-right text-[14px]">
                  <Precio valor={f.precio} />
                </td>
                <td className="px-3.5 py-3 text-right text-[14px] tabular-nums">
                  {f.stock ?? "-"}
                </td>
                <td className="px-3.5 py-3">
                  <EtiquetaOrigen origen={f.origen} />
                </td>
                <td className="px-3.5 py-3 text-[13px] text-[#4B5D70]">
                  {f.actualizadoEn ? fechaHoraLima(f.actualizadoEn) : "-"}
                </td>
                <td className="px-3.5 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => alEditar(f)}
                    aria-label={`${f.precio === null ? "Poner precio a" : "Cambiar precio de"} ${f.nombre}`}
                    className={BOTON_FILA}
                  >
                    {f.precio === null ? "Poner precio" : "Cambiar"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="grid gap-3 md:grid-cols-2 lg:hidden">
        {filas.map((f) => (
          <li key={`${f.tipo}-${f.id}`}>
            <article className="flex h-full flex-col gap-2.5 rounded-[14px] border border-guirose-espuma-fuerte bg-white p-4">
              <div className="flex flex-col gap-0.5">
                <h3 className="text-[15px] leading-snug font-bold">
                  {f.nombre}
                </h3>
                <p className="text-[13px] text-[#4B5D70]">
                  {f.detalle} - <CodigoErp valor={f.erpId} />
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[14px]">
                <Precio valor={f.precio} />
                <span className="text-[#3D4F63]">Stock: {f.stock ?? "-"}</span>
                <EtiquetaOrigen origen={f.origen} />
              </div>
              {f.actualizadoEn && (
                <p className="text-[13px] text-[#4B5D70]">
                  Actualizado: {fechaHoraLima(f.actualizadoEn)}
                </p>
              )}
              <div className="mt-auto pt-1">
                <button
                  type="button"
                  onClick={() => alEditar(f)}
                  aria-label={`${f.precio === null ? "Poner precio a" : "Cambiar precio de"} ${f.nombre}`}
                  className={`${BOTON_FILA} w-full`}
                >
                  {f.precio === null ? "Poner precio" : "Cambiar precio"}
                </button>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}