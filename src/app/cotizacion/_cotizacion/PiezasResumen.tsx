import type { ReactNode } from "react";
import { PencilSimpleIcon } from "@phosphor-icons/react/ssr";
import type { LineaResumen } from "@/cotizacion/resolver";
import FotoAccesorio from "@/app/equipamiento/_equipamiento/FotoAccesorio";
import { enlace } from "./estilos";

export function TituloSeccion({
  children,
  accion,
}: {
  children: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-[26px] leading-tight font-bold tracking-[-0.02em] text-guirose-marino lg:text-[28px]">
          {children}
        </h2>
        {accion}
      </div>
      <div className="relative mt-3 h-px bg-guirose-espuma-fuerte">
        <span className="absolute top-0 left-0 h-0.5 w-24 -translate-y-px bg-guirose-azul" />
      </div>
    </div>
  );
}

export function Cambiar({
  href,
  children,
}: {
    href: string;
    children: ReactNode;
}) {
  return (
    <a href={href} className={enlace}>
      <PencilSimpleIcon aria-hidden="true" className="h-[18px] w-[18px]" />
      {children}
    </a>
  );
}

export function Tarjeta({
  linea,
  horizontal = false,
}: {
  linea: LineaResumen;
  horizontal?: boolean;
}) {
  const cantidad = linea.cantidad !== undefined && (
    <span className="absolute top-1.5 right-1.5 flex h-[30px] min-w-[30px] items-center justify-center rounded-full bg-guirose-accion px-2 text-[15px] font-bold text-white">
      x{linea.cantidad}
    </span>
  );

  if (horizontal) {
    return (
      <li className="grid w-full grid-cols-[88px_1fr] items-center gap-x-4 rounded-2xl border-[1.5px] border-guirose-espuma-fuerte p-2.5 pr-6 sm:w-auto sm:min-w-[340px]">
        <div className="relative row-span-2 h-[88px] w-[88px] overflow-hidden rounded-xl">
          <div className="absolute inset-0">
            <FotoAccesorio
              foto={linea.foto}
              className="h-full w-full rounded-xl bg-guirose-espuma"
            />
          </div>
          {cantidad}
        </div>
        <p className="self-end text-sm font-semibold text-guirose-accion">
          {linea.etiqueta}
        </p>
        <p className="self-start text-[15px] leading-snug font-semibold text-guirose-marino">
          {linea.nombre}
          {linea.detalle && (
            <span className="mt-0.5 block text-sm font-normal text-guirose-texto">
              {linea.detalle}
            </span>
          )}
        </p>
      </li>
    );
  }

  return (
    <li className="flex w-[calc(50%-6px)] flex-col gap-1.5 sm:w-44">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl sm:aspect-square">
        <div className="absolute inset-0">
          <FotoAccesorio
            foto={linea.foto}
            className="h-full w-full rounded-xl bg-guirose-espuma"
          />
        </div>
        {cantidad}
      </div>
      <p className="text-sm font-semibold text-guirose-accion">
        {linea.etiqueta}
      </p>
      <p className="text-[15px] leading-snug font-semibold text-guirose-marino">
        {linea.nombre}
        {linea.detalle && (
          <span className="mt-0.5 block text-sm font-normal text-guirose-texto">
            {linea.detalle}
          </span>
        )}
      </p>
    </li>
  );
}