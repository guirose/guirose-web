"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListIcon, SignOutIcon, XIcon } from "@phosphor-icons/react/ssr";
import { useMiembro } from "@/panel/contexto";
import { MENU, esActivo } from "./menu";

const NOMBRE_ROL = { admin: "Administrador", ventas: "Ventas" } as const;

// Marco del panel: menú lateral a la izquierda y el contenido a la derecha.
// En celular el menú se esconde y se abre con el botón de arriba
export default function Armazon({ children }: { children: ReactNode }) {
  const { miembro, salir } = useMiembro();
  const ruta = usePathname();
  const [abierto, setAbierto] = useState(false);

  const elementos = MENU.filter((e) => !e.soloAdmin || miembro.rol === "admin");

  return (
    <div className="min-h-screen bg-[#F4F8FC] text-guirose-marino md:flex">
      <header className="flex items-center justify-between border-b border-guirose-espuma-fuerte bg-white px-5 py-3 md:hidden">
        <span className="text-lg font-bold tracking-wide">GUIROSE</span>
        <button
          type="button"
          onClick={() => setAbierto(!abierto)}
          aria-expanded={abierto}
          aria-controls="menu-panel"
          className="inline-flex min-h-11 touch-manipulation select-none items-center gap-2 rounded-lg px-3 font-semibold text-guirose-accion focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
        >
          {abierto ? <XIcon aria-hidden="true" className="h-5 w-5" /> : <ListIcon aria-hidden="true" className="h-5 w-5" />}
          Menú
        </button>
      </header>

      <aside
        id="menu-panel"
        className={`${abierto ? "flex" : "hidden"} flex-col gap-6 border-r border-guirose-espuma-fuerte bg-white px-4 py-6 md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0`}
      >
        <div className="hidden px-3 md:block">
          <div className="text-[22px] leading-tight font-bold tracking-wide">GUIROSE</div>
          <div className="text-[13px] font-medium text-[#4B5D70]">Panel del catálogo</div>
        </div>

        <nav aria-label="Secciones del panel" className="flex flex-col gap-1">
          {elementos.map(({ clave, href, texto, Icono }) => {
            const activo = esActivo(href, ruta);
            return (
              <Link
                key={clave}
                href={href}
                onClick={() => setAbierto(false)}
                aria-current={activo ? "page" : undefined}
                className={`flex h-11 touch-manipulation select-none items-center gap-3 rounded-[10px] px-3 text-[15px] transition-colors duration-150 ease-out focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul ${
                  activo
                    ? "bg-guirose-espuma font-semibold text-guirose-accion"
                    : "font-medium text-guirose-texto hover:bg-[#F4F8FC] hover:text-guirose-marino"
                }`}
              >
                <Icono aria-hidden="true" className="h-5 w-5" />
                {texto}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-1 border-t border-guirose-espuma-fuerte px-3 pt-4">
          <div className="text-[14px] font-semibold">{miembro.nombre}</div>
          <div className="text-[13px] text-[#4B5D70]">{NOMBRE_ROL[miembro.rol]}</div>
          <button
            type="button"
            onClick={salir}
            className="mt-2 inline-flex min-h-11 touch-manipulation select-none items-center gap-2 text-left text-[14px] font-semibold text-guirose-accion hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
          >
            <SignOutIcon aria-hidden="true" className="h-5 w-5" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-5 py-8 md:px-10 md:py-10">{children}</main>
    </div>
  );
}