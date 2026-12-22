"use client";

import Link from "next/link";
import { tituloTipo } from "@/panel/modelos";
import { cuantasFotos, enLaWeb, type FilaPotencia } from "@/panel/potencias";
import { usePotencias } from "@/panel/usePotencias";
import { EtiquetaActivo } from "../accesorios/FilaAccesorios";
import {
  BOTON_FILA,
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
} from "../precios/clases";

const ENLACE =
  "inline-flex min-h-11 items-center text-[15px] font-bold text-guirose-accion hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

const COLUMNAS = ["Potencia", "Tipo", "Línea", "Modelos", "Fotos", "Estado"];

function textoModelos(p: FilaPotencia): string {
  return `${p.modelos.length} (${enLaWeb(p)} en la web)`;
}

function Fotos({ potencia }: { potencia: FilaPotencia }) {
  const { cargadas, total } = cuantasFotos(potencia);
    return (
    <span
      className={`inline-flex h-[26px] items-center rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap ${
        cargadas === total
          ? "bg-[#E3F3EA] text-[#0F6B40]"
          : "bg-[#FFF4DB] text-[#5C3B00]"
      }`}
    >
      {cargadas} de {total}
    </span>
  );
}

// Pantalla "Potencias"
export default function ListaPotencias() {
  const { carga, recargar } = usePotencias();

  if (carga.paso === "cargando")
    return (
      <p role="status" className="text-guirose-texto">
        Cargando potencias…
      </p>
    );

  if (carga.paso === "error")
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-4">
        <h1 className="text-3xl leading-tight font-bold">Potencias</h1>
        <p className="font-semibold text-[#B3261E]">{carga.mensaje}</p>
        <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
          Reintentar
        </button>
      </div>
    );

  const { filas } = carga;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex max-w-2xl flex-col gap-1.5">
          <h1 className="text-3xl leading-tight font-bold">Potencias</h1>
          <p className="text-[15px] leading-normal text-[#3D4F63]">
            Cada potencia tiene su ficha técnica, su texto y dos fotos por cada
            mando, que comparten sus modelos.
          </p>
        </div>
        <Link href="/admin/potencia?nuevo=1" className={BOTON_PRINCIPAL}>
          Nueva potencia
        </Link>
      </header>

      {filas.length === 0 && (
        <p className="text-guirose-texto">Todavía no hay potencias.</p>
      )}

      {/* Tabla para pantallas anchas */}
      {filas.length > 0 && (
        <div className="hidden overflow-x-auto rounded-[14px] border border-guirose-espuma-fuerte bg-white min-[1100px]:block">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">Potencias del catálogo</caption>
            <thead>
              <tr className="border-b border-guirose-espuma-fuerte bg-guirose-espuma text-[13px] font-semibold text-[#3D4F63]">
                {COLUMNAS.map((c) => (
                  <th key={c} scope="col" className="px-3.5 py-2.5">
                    {c}
                  </th>
                ))}
                <th scope="col" className="px-3.5 py-2.5">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filas.map((p) => (
                <tr
                  key={p.id}
                  className="border-b border-guirose-espuma-fuerte text-[14px] last:border-b-0"
                >
                  <th scope="row" className="px-3.5 py-2 font-normal">
                    <Link
                      href={`/admin/potencia?id=${p.id}`}
                      className={ENLACE}
                    >
                      {p.hp} HP
                    </Link>
                  </th>
                  <td className="px-3.5 py-2">{tituloTipo(p.tipo)}</td>
                  <td className="px-3.5 py-2">{p.linea}</td>
                  <td className="px-3.5 py-2">{textoModelos(p)}</td>
                  <td className="px-3.5 py-2">
                    <Fotos potencia={p} />
                  </td>
                  <td className="px-3.5 py-2">
                    <EtiquetaActivo activo={p.activo} />
                  </td>
                  <td className="px-3.5 py-2 text-right">
                    <Link
                      href={`/admin/potencia?id=${p.id}`}
                      className={BOTON_FILA}
                      aria-label={`Editar ${p.hp} HP de ${tituloTipo(p.tipo)}`}
                    >
                      Editar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Una tarjeta por potencia, para celular y pantallas medianas */}
      <ul className="grid gap-3 md:grid-cols-2 min-[1100px]:hidden">
        {filas.map((p) => (
          <li
            key={p.id}
            className="flex flex-col gap-2.5 rounded-[14px] border border-guirose-espuma-fuerte bg-white p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <h2>
                <Link href={`/admin/potencia?id=${p.id}`} className={ENLACE}>
                  {p.hp} HP - {tituloTipo(p.tipo)}
                </Link>
              </h2>
              <EtiquetaActivo activo={p.activo} />
            </div>
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 text-[14px]">
              <dt className="text-[#4B5D70]">Línea</dt>
              <dd>{p.linea}</dd>
              <dt className="text-[#4B5D70]">Modelos</dt>
              <dd>{textoModelos(p)}</dd>
              <dt className="text-[#4B5D70]">Fotos</dt>
              <dd>
                <Fotos potencia={p} />
              </dd>
            </dl>
            <Link
              href={`/admin/potencia?id=${p.id}`}
              className={`${BOTON_FILA} w-full`}
              aria-label={`Editar ${p.hp} HP de ${tituloTipo(p.tipo)}`}
            >
              Editar
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}