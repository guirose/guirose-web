"use client";

import AnimarAlVer from "@/ui/AnimarAlVer";
import BarraFicha from "@/ui/BarraFicha";
import Boton from "@/ui/Boton";
import PasosCotizacion from "@/ui/PasosCotizacion";
import { actividadesDe } from "@/contenido/actividades";
import {
  fichaDe,
  fotoDe,
  fotoLanchaDe,
  infoTipo,
  motorPara,
  pesoDe,
  rutaDe,
  tieneDosMandos,
  vecinosDe,
  type Altura,
  type Motor,
  type TipoMotor,
  type Variante,
} from "@/contenido/motores";
import { useActividad } from "@/contenido/useActividad";
import { useMotoresVivos } from "@/contenido/useMotoresVivos";
import { useUsoDelModelo } from "@/cotizacion/useUsoDelModelo";
import { ruta } from "@/ruta";
import BannerFicha from "./BannerFicha";
import FotosFicha from "./FotosFicha";
import TablaFicha from "./TablaFicha";
import TarjetaModelo from "./TarjetaModelo";

const COLA: Record<Altura, string> = {
  15: "Cola corta 15″",
  20: "Cola larga 20″",
  25: "Cola extra larga 25″",
};

const COLOR_TIPO: Record<TipoMotor, string> = {
  "2-tiempos": "bg-guirose-rojo",
  "4-tiempos": "bg-guirose-accion",
};

type Props = { motor: Motor; variante: Variante };

export default function HojaModelo({
  motor: publicado,
  variante: variantePublicada,
}: Props) {
  // los datos publicados, con los cambios de hoy encima
  const [motor] = useMotoresVivos([publicado]);
  const variante =
    motor.variantes.find((v) => v.codigo === variantePublicada.codigo) ??
    variantePublicada;
  const tipo = motor.tipo;
  const info = infoTipo[tipo];
  const { anterior, siguiente } = vecinosDe(motor, useActividad());
  const dosMandos = tieneDosMandos(motor);

  const { uso = null } = useUsoDelModelo(tipo, variante.codigo);
  const actividades = actividadesDe(variante.usos);
  const falta = actividades.length > 1 && !uso;
  const puedeCambiar = (motorPara(motor, uso) ?? motor).variantes.length > 1;
  const hrefEquipamiento = ruta(`/equipamiento/${tipo}/${variante.codigo}`);

  const alt = `Motor Mercury ${motor.linea} de ${motor.hp} HP, ${variante.control.toLowerCase()}`;

  const claves = [
    { valor: motor.datos.cilindrada, etiqueta: "Cilindrada" },
    { valor: pesoDe(variante), etiqueta: "Peso" },
    { valor: `${variante.altura}″`, etiqueta: "Altura" },
  ];

  return (
    <>
      <BannerFicha />

      <div className="mx-auto max-w-[1440px] px-6 lg:px-[67px]">
        <BarraFicha
          migas={[
            { texto: "Motores", href: ruta("/motores") },
            { texto: info.nombre, href: ruta(`/motores/${tipo}`) },
            // con dos mandos, la potencia lleva a la hoja de elegir mando
            dosMandos
              ? { texto: `${motor.hp} HP`, href: ruta(rutaDe(motor)) }
              : { texto: `${motor.hp} HP` },
            ...(dosMandos ? [{ texto: variante.codigo }] : []),
          ]}
          anterior={
            anterior && {
              texto: `${anterior.hp} HP`,
              href: ruta(anterior.href),
            }
          }
          siguiente={
            siguiente && {
              texto: `${siguiente.hp} HP`,
              href: ruta(siguiente.href),
            }
          }
        />

        <AnimarAlVer className="mt-4 grid gap-6 pb-10 lg:grid-cols-2 lg:items-start lg:gap-14 lg:pb-12">
          {/* foto fija al bajar */}
          <div className="rounded-[28px] bg-guirose-espuma p-4 sm:p-5 lg:sticky lg:top-26">
            <FotosFicha
              hp={motor.hp}
              foto={fotoDe(motor, variante)}
              fotoLancha={fotoLanchaDe(variante, uso)}
              alt={alt}
              altLancha={`${alt}, en una embarcación`}
            />
            <p className="mt-3 px-1 text-[13px] text-guirose-texto">
              *Imagen referencial.
            </p>
          </div>

          {/* contenido que se desplaza */}
          <div className="ficha-info min-w-0 lg:pt-2">
            <div className="flex gap-2">
              <span
                className={`rounded-full px-3 py-1 text-sm font-semibold text-white ${COLOR_TIPO[tipo]}`}
              >
                {info.nombre}
              </span>
              <span className="rounded-full border border-guirose-accion px-3 py-1 text-sm font-semibold text-guirose-accion">
                {motor.linea}
              </span>
            </div>

            <h1 className="mt-4 text-[32px] font-extrabold leading-[1.1] tracking-[-0.02em] text-guirose-marino lg:text-[44px]">
              Mercury {motor.linea} {motor.hp} HP
            </h1>
            <p className="mt-3 max-w-[560px] text-base text-guirose-texto lg:text-lg">
              {motor.descripcion}
            </p>

            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
              {claves.map((c) => (
                <div
                  key={c.etiqueta}
                  className="border-l-2 border-guirose-accion pl-4"
                >
                  <dd className="whitespace-nowrap text-lg font-bold text-guirose-marino lg:text-xl">
                    {c.valor}
                  </dd>
                  <dt className="text-sm text-guirose-texto">{c.etiqueta}</dt>
                </div>
              ))}
            </dl>

            <TablaFicha filas={fichaDe(motor)} />

            <TarjetaModelo
              codigo={variante.codigo}
              configuracion={[
                variante.control,
                COLA[variante.altura],
                `Elevación ${variante.inclinacion.toLowerCase()}`,
              ]}
              hrefEquipamiento={hrefEquipamiento}
              hrefCambiar={puedeCambiar ? ruta(rutaDe(motor)) : undefined}
              mandoUnico={puedeCambiar ? undefined : variante.control}
              actividades={actividades}
              uso={uso}
            />
          </div>
        </AnimarAlVer>
      </div>

      <PasosCotizacion />

      {/* celular */}
      <div className="sticky bottom-0 z-30 flex items-center gap-3 border-t border-guirose-espuma-fuerte bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
        <p className="min-w-0 flex-1 text-sm text-guirose-texto">
          Tu modelo
          <span className="block text-lg font-bold text-guirose-marino">
            {variante.codigo}
          </span>
        </p>
        {falta ? (
          <a
            href="#para-que"
            className="flex min-h-13 items-center rounded-[5px] bg-[#D3DFEB] px-4 text-center text-base leading-tight font-semibold text-[#3D4F63]"
          >
            Elige para qué lo usarás
          </a>
        ) : (
          <Boton
            href={hrefEquipamiento}
            variante="relleno"
            className="h-13 shrink-0 justify-center gap-2 px-5 text-base font-semibold"
          >
            Continuar
          </Boton>
        )}
      </div>
    </>
  );
}
