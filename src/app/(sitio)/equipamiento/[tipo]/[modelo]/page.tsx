import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BarraFicha from "@/ui/BarraFicha";
import { equipamientoDe } from "@/contenido/equipamiento";
import {
  buscarVariante,
  esTipoMotor,
  fotoDe,
  infoTipo,
  rutaDe,
  variantesOfrecidas,
} from "@/contenido/motores";
import { ruta } from "@/ruta";
import PasosCotizacion from "@/ui/PasosCotizacion";
import { BarraVivo, PanelVivo } from "../../_equipamiento/ResumenVivo";
import ContinuarSinEquipo from "../../_equipamiento/ContinuarSinEquipo";
import Image from "next/image";
import HeroInterno from "@/ui/HeroInterno";
import EquipoPorSistemas from "../../_equipamiento/EquipoPorSistemas";

type Props = { params: Promise<{ tipo: string; modelo: string }> };

export const dynamicParams = false;

// una pagina por cada variante de cada motor
export function generateStaticParams() {
  return variantesOfrecidas().map(({ tipo, codigo }) => ({
    tipo,
    modelo: codigo,
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { modelo } = await params;
  return { title: `Equipamiento ${modelo} | GUIROSE` };
}

const COLA: Record<number, string> = {
  15: "Cola corta",
  20: "Cola larga",
  25: "Cola extra larga",
};

export default async function PaginaEquipamiento({ params }: Props) {
  const { tipo, modelo } = await params;
  if (!esTipoMotor(tipo)) notFound();
  const encontrado = buscarVariante(tipo, modelo);
  if (!encontrado) notFound();

  const { motor, variante } = encontrado;
  const equipo = equipamientoDe(tipo, modelo);
  const titulo = (
    <header className="pt-2 pb-2 lg:pb-4">
      <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.02em] text-guirose-marino lg:text-[44px]">
        Equipa tu Mercury {motor.linea} {motor.hp} HP
      </h1>
    </header>
  );

  return (
    <>
      <HeroInterno
        tono="claro"
        esTituloPrincipal={false}
        titulo="Arma tu equipamiento"
        descripcion="Revisa lo que GUIROSE incluye con tu motor y suma los accesorios que necesites"
        imagen={
          <Image
            src="/imagenes/banner-ficha.jpg"
            alt=""
            fill
            sizes="(min-width: 640px) 62vw, 100vw"
            className="object-cover object-right"
          />
        }
      />
      <div className="mx-auto max-w-[1440px] px-6 pb-0 lg:px-[67px]">
        <BarraFicha
          migas={[
            { texto: "Motores", href: ruta("/motores") },
            { texto: infoTipo[tipo].nombre, href: ruta(`/motores/${tipo}`) },
            { texto: `${motor.hp} HP`, href: ruta(rutaDe(motor)) },
            { texto: "Equipamiento" },
          ]}
        />

        {equipo ? (
          <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-10">
            <div className="min-w-0">
              {titulo}

              <EquipoPorSistemas
                tipo={tipo}
                modelo={modelo}
                motor={{
                  nombre: `Mercury ${motor.linea} ${motor.hp} HP`,
                  codigo: variante.codigo,
                  rasgos: [
                    variante.control,
                    `${COLA[variante.altura]} ${variante.altura}″`,
                    `Elevación ${variante.inclinacion.toLowerCase()}`,
                  ],
                  foto: fotoDe(motor, variante),
                  hrefCambiar: ruta(rutaDe(motor)),
                }}
                grupos={equipo.ofrece.medidas}
                opcionales={equipo.agregar}
                elegibles={equipo.elegibles}
                porSistema={equipo.porSistema}
              />
            </div>
            <PanelVivo
              tipo={tipo}
              modelo={modelo}
              hrefDatos={ruta("/cotizacion/datos")}
            />
          </div>
        ) : (
          <>
            {titulo}

            <section className="mt-6 rounded-2xl bg-guirose-espuma p-6 lg:p-8">
              <h2 className="text-[24px] font-bold text-guirose-marino">
                Tu asesor confirma el equipamiento
              </h2>
              <p className="mt-2 max-w-[560px] text-lg text-guirose-texto">
                Para este modelo el equipo se define contigo. Continúa con tu
                cotización y tu asesor te enviará la lista completa por
                WhatsApp.
              </p>
              <ContinuarSinEquipo tipo={tipo} modelo={modelo} />
            </section>
          </>
        )}
      </div>

      {equipo && (
        <>
          <PasosCotizacion />
          <BarraVivo
            tipo={tipo}
            modelo={modelo}
            hrefDatos={ruta("/cotizacion/datos")}
          />
        </>
      )}
    </>
  );
}
