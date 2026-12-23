"use client";

import { useMemo, type MouseEvent } from "react";
import Image from "next/image";
import {
  ArrowRightIcon,
  CaretUpIcon,
  CheckIcon,
} from "@phosphor-icons/react/ssr";
import type { Equipamiento } from "@/contenido/equipamiento";
import { type TipoMotor } from "@/contenido/motores";
import {
  resolverCotizacion,
  type LineaResumen,
  type ResumenCotizacion,
} from "@/cotizacion/resolver";
import { useCotizacion } from "@/cotizacion/useCotizacion";
import { textoCorto, textoSinElegir } from "@/app/(sitio)/cotizacion/_cotizacion/PanelCotizacion";
import {
  botonPrincipal,
  plural,
} from "@/app/(sitio)/cotizacion/_cotizacion/estilos";

// una fila del resumen: lo que se eligió y a dónde lleva para cambiarlo
type Fila = {
  clave: string;
  etiqueta: string;
  valor: string[];
  href?: string;
};

// filas que van juntas bajo un título
type Grupo = { titulo?: string; filas: Fila[] };

type Props = {
  tipo: TipoMotor;
  modelo: string;
  equipo: Equipamiento;
  hrefDatos: string;
};

function valorDe(linea: LineaResumen): string[] {
  if (linea.porConsultar) return ["Por consultar"];
  if (linea.lista) return linea.lista.map((m) => `${m.texto} × ${m.cantidad}`);
  const base = linea.detalle ?? "Agregado";
  return [
    linea.cantidad && linea.cantidad > 1 ? `${base} × ${linea.cantidad}` : base,
  ];
}

// reparte lo elegido por sistema
function armarGrupos(r: ResumenCotizacion): Grupo[] {
  const fila = (linea: LineaResumen, href: string): Fila => ({
    clave: linea.clave,
    etiqueta: linea.nombre,
    valor: valorDe(linea),
    href,
  });

  const grupos: Grupo[] = [];
  if (r.motorBloque.elegidas.length > 0) {
    grupos.push({
      filas: r.motorBloque.elegidas.map((l) => fila(l, "#medidas-motor")),
    });
  }

  const loDemas: Fila[] = [];
  for (const bloque of r.sistemas) {
    const href = `#sistema-${bloque.sistema}`;
    if (bloque.elegidas.length > 0) {
      grupos.push({
        titulo: bloque.titulo,
        filas: bloque.elegidas.map((l) => fila(l, href)),
      });
    } else {
      loDemas.push({
        clave: href,
        etiqueta: bloque.titulo,
        valor: [textoSinElegir(bloque)],
        href,
      });
    }
  }
  if (r.totalIncluidos > 0) {
    loDemas.push({
      clave: "incluido-con-tu-motor",
      etiqueta: "Incluido con tu motor",
      valor: [plural(r.totalIncluidos, "ítem", "ítems")],
    });
  }
  if (r.totalNecesarios > 0) {
    loDemas.push({
      clave: "necesario-para-tu-motor",
      etiqueta: "Necesario para tu motor",
      valor: [plural(r.totalNecesarios, "ítem", "ítems")],
    });
  }
  if (loDemas.length > 0) {
    grupos.push({ titulo: "Lo demás de tu equipo", filas: loDemas });
  }
  return grupos;
}

// lee lo que el cliente va eligiendo y lo convierte en resumen
function useResumenVivo(
  tipo: TipoMotor, 
  modelo: string,
  equipo: Equipamiento,
) {
  const { seleccion } = useCotizacion();
  return useMemo(() => {
    if (!seleccion || seleccion.tipo !== tipo || seleccion.modelo !== modelo) {
      return null;
    }
    const resumen = resolverCotizacion(seleccion, equipo);
    return resumen && !resumen.sinEquipamiento ? resumen : null;
  }, [seleccion, tipo, modelo, equipo]);
}

function Filas({
  grupos,
  alElegir,
}: {
  grupos: Grupo[];
  alElegir?: (evento: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <>
      {grupos.map((grupo, i) => (
        <div key={grupo.titulo ?? `grupo-${i}`} className="mt-4 first:mt-2">
          {grupo.titulo && (
            <h3 className="text-[15px] font-bold text-guirose-accion">
              {grupo.titulo}
            </h3>
          )}
          <ul>
            {grupo.filas.map((fila) => {
              const contenido = (
                <>
                  <span className="text-guirose-texto">{fila.etiqueta}</span>
                  <span className="shrink-0 text-right font-bold whitespace-nowrap text-guirose-marino group-hover:underline">
                    {fila.valor.map((v) => (
                      <span key={v} className="block">
                        {v}
                      </span>
                    ))}
                  </span>
                </>
              );
              const clases =
                "flex min-h-11 items-center justify-between gap-4 border-t border-guirose-espuma-fuerte py-2 text-[15px] leading-snug";
              return (
                <li key={fila.clave}>
                  {fila.href ? (
                    <a
                      href={fila.href}
                      onClick={alElegir}
                      className={`group ${clases} focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul`}
                    >
                      {contenido}
                    </a>
                  ) : (
                    <div className={clases}>{contenido}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}

function Estado({ resumen }: { resumen: ResumenCotizacion }) {
  const todas = resumen.medidasElegidas === resumen.medidas.length;
  return (
    <p
      className={`mt-4 flex items-center gap-2 text-[15px] font-semibold ${todas ? "text-[#1B7F3B]" : "text-guirose-marino"}`}
    >
      {todas ? (
        <>
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1B7F3B] text-white">
            <CheckIcon aria-hidden="true" className="h-3 w-3" weight="bold" />
          </span>
          Todas las medidas elegidas
        </>
      ) : (
        `${resumen.medidasElegidas} de ${resumen.medidas.length} medidas elegidas`
      )}
    </p>
  );
}

// panel fijo a la derecha, solo en pantallas anchas
export function PanelVivo({
  tipo,
  modelo,
  equipo,
  foto,
  hrefDatos,
}: Props & { foto: string }) {
  const resumen = useResumenVivo(tipo, modelo, equipo);
  // reserva el lugar mientras se lee lo guardado para que la página no salte
  if (!resumen) {
    return (
      <div className="hidden xl:block">
        <div
          aria-hidden="true"
          className="h-[420px] rounded-2xl bg-guirose-espuma"
        />
      </div>
    );
  }

  return (
    <div className="hidden xl:block">
      <aside
        aria-label="Resumen de tu cotización"
        className="sticky top-[158px] flex max-h-[calc(100vh-178px)] flex-col overflow-hidden rounded-2xl border border-guirose-espuma-fuerte bg-guirose-espuma"
      >
        {/* lo elegido se desplaza dentro de esta zona */}
        <div className="min-h-0 flex-1 overflow-y-auto p-6 pb-3">
          <h2 className="text-2xl font-bold text-guirose-marino">
            Tu cotización
          </h2>
          <p className="mt-1 text-[15px] leading-snug text-guirose-texto">
            Se actualiza mientras eliges. Toca una fila para cambiarla.
          </p>

          <div className="mt-4 flex items-center gap-3 rounded-xl bg-white p-3">
            <div className="relative h-14 w-14 shrink-0 rounded-lg bg-guirose-espuma">
              <Image
                src={foto}
                alt=""
                fill
                sizes="56px"
                className="object-contain p-1 mix-blend-multiply"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[17px] leading-tight font-bold text-guirose-marino">
                {resumen.nombreMotor}
              </p>
              <p className="text-sm text-guirose-texto">
                {resumen.variante.codigo}
              </p>
            </div>
          </div>

          <Filas grupos={armarGrupos(resumen)} />
          <Estado resumen={resumen} />
        </div>

        {/* el botón queda siempre a la vista, sin bajar el panel */}
        <div className="shrink-0 border-t border-guirose-espuma-fuerte bg-guirose-espuma px-6 pt-4 pb-5">
          <a
            href={hrefDatos}
            className={`${botonPrincipal} !min-h-[58px] text-lg`}
          >
            Continuar con mis datos
            <ArrowRightIcon aria-hidden="true" className="h-5 w-5" />
          </a>
        </div>
      </aside>
    </div>
  );
}

// barra fija de abajo, para celular y pantallas medianas
export function BarraVivo({ tipo, modelo, equipo, hrefDatos }: Props) {
  const resumen = useResumenVivo(tipo, modelo, equipo);
  if (!resumen) return null;

  // al elegir una fila se cierra el detalle para ver lo que se va a cambiar
  const cerrar = (evento: MouseEvent<HTMLAnchorElement>) => {
    evento.currentTarget.closest("details")?.removeAttribute("open");
  };

  return (
    <div className="sticky bottom-0 z-30 border-t border-guirose-espuma-fuerte bg-white px-4 pt-1 pb-[calc(0.75rem+env(safe-area-inset-bottom))] xl:hidden">
      <details className="group">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-[15px] font-semibold text-guirose-marino focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul [&::-webkit-details-marker]:hidden">
          <span>{textoCorto(resumen)}</span>
          <CaretUpIcon
            aria-hidden="true"
            className="h-5 w-5 shrink-0 text-guirose-accion transition duration-150 ease-out group-open:rotate-180"
          />
        </summary>
        <div className="max-h-[48vh] overflow-y-auto pb-2">
          <Filas grupos={armarGrupos(resumen)} alElegir={cerrar} />
          <Estado resumen={resumen} />
        </div>
      </details>
      <a href={hrefDatos} className={`${botonPrincipal} mt-1`}>
        Continuar con mis datos
        <ArrowRightIcon aria-hidden="true" className="h-5 w-5" />
      </a>
    </div>
  );
}