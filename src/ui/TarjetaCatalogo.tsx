import type { CSSProperties, ReactNode } from "react";

type Foto = { nota: string; imagen: ReactNode };

type Props = {
  id: string;
  hp: number;
  linea: string;
  hrefFicha: string;
  etiqueta: string; // lo que escucha quien usa lector de pantalla
  fotos: Foto[];
  visible: number; // cuál de las fotos se ve
  indice?: number;
};

// Toda la tarjeta es el enlace a la ficha
export default function TarjetaCatalogo({
  id,
  hp,
  linea,
  hrefFicha,
  etiqueta,
  fotos,
  visible,
  indice = 0,
}: Props) {
  const opacidad = (i: number) => (i === visible ? "opacity-100" : "opacity-0");

  return (
    <article
      id={id}
      style={{ "--i": indice } as CSSProperties}
      className="tarjeta-catalogo scroll-mt-40"
    >
      <a
        href={hrefFicha}
        aria-label={etiqueta}
        className="tarjeta-caja group block touch-manipulation overflow-hidden rounded-[14px] border-2 border-guirose-espuma-fuerte bg-white transition duration-150 ease-out select-none hover:border-guirose-accion active:scale-[0.98] motion-reduce:transition-none focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-guirose-azul"
      >
        <div className="relative aspect-square bg-guirose-espuma">
          <div className="absolute inset-3 origin-bottom mix-blend-multiply transition-transform duration-[250ms] ease-out group-hover:scale-[1.04] motion-reduce:group-hover:scale-100">
            {fotos.map((f, i) => (
              <div
                key={f.nota}
                className={`absolute inset-0 mix-blend-plus-lighter transition-opacity duration-1000 ease-in-out motion-reduce:transition-none ${opacidad(i)}`}
              >
                {f.imagen}
              </div>
            ))}
          </div>
        </div>

        {/* las notas van una encima de otra: la tarjeta no cambia de tamaño */}
        <p className="grid min-h-[38px] place-items-center bg-[#D5E7F6] px-2 text-center text-sm leading-tight font-semibold text-guirose-marino">
          {fotos.map((f, i) => (
            <span
              key={f.nota}
              className={`col-start-1 row-start-1 transition-opacity duration-500 ease-in-out motion-reduce:transition-none ${i === visible ? "opacity-100 delay-500" : "opacity-0"}`}
            >
              {f.nota}
            </span>
          ))}
        </p>

        <div className="flex flex-col items-center gap-2 px-3 pt-3 pb-3.5 text-center">
          <p className="text-[28px] font-extrabold leading-none text-guirose-marino lg:text-[32px]">
            {hp}
            <span className="ml-1 text-sm font-bold text-guirose-texto lg:text-base">
              HP
            </span>
          </p>
          <span className="rounded-full bg-guirose-espuma px-2.5 py-1 text-xs font-bold text-guirose-accion">
            {linea}
          </span>
        </div>
      </a>
    </article>
  );
}