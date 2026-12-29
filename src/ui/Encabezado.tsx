"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileTextIcon,
  ListIcon,
  MagnifyingGlassIcon,
  XIcon,
} from "@phosphor-icons/react/ssr";
import type { EnlaceMenu } from "@/contenido/navegacion";
import { useCotizacion } from "@/cotizacion/useCotizacion";
import logoBlanco from "@/recursos/logo-guirose-blanco.png";
import BuscadorMotores from "./BuscadorMotores";
import Enlace from "./Enlace";
import MenuCelular from "./MenuCelular";

type Props = {
  menu: EnlaceMenu[];
  asesor: string;
  direccion: string;
};

const FOCO =
  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#FFC533]";
const REDONDO = `grid h-11 w-11 shrink-0 touch-manipulation place-items-center rounded-full border border-white transition duration-150 ease-out hover:bg-white hover:text-guirose-marino active:scale-[0.95] lg:h-12 lg:w-12 ${FOCO}`;

const esActual = (camino: string, enlace: EnlaceMenu) =>
  enlace.paginas?.some((p) => camino === p || camino.startsWith(`${p}/`)) ??
  false;

// El menú de todas las páginas
export default function Encabezado({ menu, asesor, direccion }: Props) {
  const camino = usePathname();
  const enPortada = camino === "/";
  const [abierto, setAbierto] = useState<"buscar" | "menu" | null>(null);
  const { seleccion } = useCotizacion();
  const cantidad = seleccion ? 1 : 0;
  const buscando = abierto === "buscar";
  const cerrar = () => setAbierto(null);

  return (
    <header
      onKeyDown={(e) => {
        if (e.key === "Escape" && buscando) cerrar();
      }}
      className={`z-40 text-white ${
        enPortada
          ? `absolute inset-x-0 top-0 ${buscando ? "bg-guirose-marino" : ""}`
          : "sticky top-0 bg-guirose-marino"
      }`}
    >
      <div
        className={`mx-auto flex h-[72px] max-w-[1440px] items-center gap-2.5 px-4 sm:px-6 lg:gap-7 ${
          enPortada ? "lg:h-[88px] lg:px-[88px]" : "lg:h-20 lg:px-[67px]"
        }`}
      >
        <Link
          href="/"
          aria-label="GUIROSE, inicio"
          className={`mr-auto shrink-0 rounded-md ${FOCO}`}
        >
          <Image
            src={logoBlanco}
            alt="GUIROSE"
            preload
            className="h-11 w-auto lg:h-[54px]"
          />
        </Link>

        <nav aria-label="Principal" className="mx-auto hidden xl:block">
          <ul className="flex gap-[22px]">
            {menu.map((e) => (
              <li key={e.texto}>
                <Enlace
                  href={e.href}
                  aria-current={esActual(camino, e) ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-sm text-base font-semibold underline-offset-[6px] hover:underline aria-[current=page]:shadow-[inset_0_-3px_0_#FFC533] aria-[current=page]:hover:no-underline ${FOCO}`}
                >
                  {e.texto}
                </Enlace>
              </li>
            ))}
          </ul>
        </nav>

        <button
          type="button"
          onClick={() => setAbierto(buscando ? null : "buscar")}
          aria-expanded={buscando}
          aria-controls="buscador-motores"
          aria-label={buscando ? "Cerrar la búsqueda" : "Buscar un motor"}
          className={REDONDO}
        >
          {buscando ? (
            <XIcon aria-hidden="true" className="h-[22px] w-[22px]" />
          ) : (
            <MagnifyingGlassIcon
              aria-hidden="true"
              className="h-[22px] w-[22px]"
            />
          )}
        </button>

        <Link
          href={cantidad > 0 ? "/cotizacion/datos" : "/motores"}
          aria-label={`Mi cotización, ${cantidad === 1 ? "1 motor" : "vacía"}`}
          className={`relative flex h-11 min-w-11 shrink-0 touch-manipulation items-center justify-center gap-2.5 rounded-full border border-white text-base font-semibold transition duration-150 ease-out hover:bg-white hover:text-guirose-marino active:scale-[0.97] lg:h-12 lg:border-2 lg:px-5 ${FOCO}`}
        >
          <FileTextIcon aria-hidden="true" className="h-[22px] w-[22px]" />
          <span className="hidden lg:inline">Mi cotización ({cantidad})</span>
          {cantidad > 0 && (
            <span
              aria-hidden="true"
              className="absolute -top-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-[#FFC533] text-[13px] font-bold text-guirose-marino lg:hidden"
            >
              {cantidad}
            </span>
          )}
        </Link>

        <button
          type="button"
          onClick={() => setAbierto("menu")}
          aria-haspopup="dialog"
          aria-label="Abrir el menú"
          className={`xl:hidden ${REDONDO}`}
        >
          <ListIcon aria-hidden="true" className="h-[26px] w-[26px]" />
        </button>
      </div>

      {buscando && (
        <div
          id="buscador-motores"
          className="panel-movil absolute inset-x-0 top-full max-h-[calc(100dvh-72px)] overflow-y-auto overscroll-contain bg-white py-6 text-guirose-marino shadow-[0_18px_36px_rgba(8,43,76,0.22)]"
        >
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-[67px]">
            <BuscadorMotores alElegir={cerrar} />
          </div>
        </div>
      )}
      {abierto === "menu" && (
        <MenuCelular
          menu={menu}
          asesor={asesor}
          direccion={direccion}
          alCerrar={cerrar}
        />
      )}
    </header>
  );
}