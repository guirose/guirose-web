import Link from "next/link";
import { enlaceAsesor } from "@/contenido/navegacion";
import Enlace from "@/ui/Enlace";
import { BOTON_AMARILLO, MARGEN } from "./clases";
import Horario from "./Horario";
import Marcas from "./Marcas";
import Olas from "./Olas";
import Punto from "./Punto";

export default function Nosotros() {
  return (
    <section aria-labelledby="titulo-nosotros" className="agua-honda">
      <div
        className={`relative pt-[310px] pb-[30px] lg:pt-[190px] lg:pb-[38px] ${MARGEN}`}
      >
        {/* celular: el bote sale de las olas y se queda sobre el título */}
        <Punto
          escala={0.6}
          className="top-[172px] left-1/2 md:top-[150px] lg:hidden"
        />

        <div className="grid items-center lg:grid-cols-[minmax(0,1fr)_120px_370px] lg:gap-7 xl:grid-cols-[minmax(0,1fr)_200px_430px] xl:gap-[clamp(16px,2.6vw,40px)]">
          <div>
            <h2
              id="titulo-nosotros"
              className="text-[clamp(40px,5.3vw,80px)] leading-none font-bold tracking-[-0.035em]"
            >
              Somos GUIROSE
            </h2>
            <p className="mt-[18px] text-[clamp(20px,1.8vw,26px)] leading-[1.3] font-semibold text-[#FFC533]">
              Distribuidor autorizado de Mercury
            </p>
            <p className="mt-5 max-w-[27em] text-lg leading-[1.55] text-pretty text-[#DDEBF0]">
              Ayudamos a quienes trabajan en el mar y en el río a elegir su
              motor y a equiparlo bien. Te asesoramos antes de comprar y
              seguimos contigo después de la entrega.
            </p>
            <div className="mt-[34px] flex flex-wrap items-center gap-x-7 gap-y-3.5">
              <Enlace
                href={enlaceAsesor("Hola, quiero conversar con un asesor.")}
                className={BOTON_AMARILLO}
              >
                Escribir por WhatsApp
              </Enlace>
              <Link
                href="/garantia"
                className="inline-flex min-h-11 items-center rounded-sm text-lg font-semibold underline underline-offset-[5px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Ver la garantía
              </Link>
            </div>
          </div>

          <div className="relative hidden min-h-[560px] self-stretch lg:block">
            <Punto escala={0.5} className="-top-[150px] left-[56%]" />
            <Punto escala={0.58} className="top-[calc(100%-170px)] left-1/2" />
          </div>

          <div className="mt-[52px] lg:mt-0">
            <Horario />
          </div>
        </div>

        <Marcas />

        <Olas className="olas-marcas -bottom-px text-guirose-marino" />
      </div>
    </section>
  );
}