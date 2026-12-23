import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  buscarVariante,
  esTipoMotor,
  infoTipo,
  rutaDe,
  variantesOfrecidas,
} from "@/contenido/motores";
import { ruta } from "@/ruta";
import BarraFicha from "@/ui/BarraFicha";
import HeroInterno from "@/ui/HeroInterno";
import VistaEquipo from "../../_equipamiento/VistaEquipo";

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

export default async function PaginaEquipamiento({ params }: Props) {
  const { tipo, modelo } = await params;
  if (!esTipoMotor(tipo)) notFound();
  const encontrado = buscarVariante(tipo, modelo);
  if (!encontrado) notFound();

  const { motor, variante } = encontrado;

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
      <VistaEquipo motor={motor} variante={variante}>
        <BarraFicha
          migas={[
            { texto: "Motores", href: ruta("/motores") },
            { texto: infoTipo[tipo].nombre, href: ruta(`/motores/${tipo}`) },
            { texto: `${motor.hp} HP`, href: ruta(rutaDe(motor)) },
            { texto: "Equipamiento" },
          ]}
        />
      </VistaEquipo>
    </>
  );
}