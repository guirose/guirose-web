import Link from "next/link";
import { BOTON_AMARILLO, BOTON_BORDE, MARGEN } from "./clases";
import Punto from "./Punto";

export default function Inicio() {
  return (
    <section
      className={`relative pt-[86px] pb-[370px] md:min-h-[778px] md:pt-[172px] md:pb-0 ${MARGEN}`}
    >
      <Punto
        escala={1.24}
        className="top-[calc(100%-178px)] left-[58%] md:top-[410px] md:left-[80%] xl:left-[77%]"
      />
      <h1 className="max-w-[8.6em] text-[clamp(40px,5.7vw,88px)] leading-[1.03] font-bold tracking-[-0.035em]">
        Encuentra el motor ideal para tu embarcación
      </h1>
      <p className="mt-3 max-w-[25em] text-[17px] leading-normal text-pretty text-[#DDEBF0] md:mt-5 md:text-xl md:leading-[1.55]">
        Elige tu actividad, arma tu equipo y recibe tu cotización en PDF, con
        precios.
      </p>
      <div className="mt-[18px] flex flex-wrap gap-2.5 md:mt-[34px] md:max-w-[440px] md:gap-3.5 lg:max-w-none">
        <a href="#actividad" className={BOTON_AMARILLO}>
          Elegir por actividad
        </a>
        <Link href="/motores" className={BOTON_BORDE}>
          Ver todos los motores
        </Link>
      </div>
    </section>
  );
}