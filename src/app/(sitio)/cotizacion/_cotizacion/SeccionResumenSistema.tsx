import type { BloqueResumen } from "@/cotizacion/resolver";
import Incluidos from "@/app/(sitio)/equipamiento/_equipamiento/Incluidos";
import { Cambiar, Tarjeta, TituloSeccion } from "./PiezasResumen";

type Props = {
  bloque: BloqueResumen;
  hrefCambiar: string;
};

export default function SeccionResumenSistema({ bloque, hrefCambiar }: Props) {
  const idTitulo = `resumen-${bloque.sistema}`;

  const pocas = bloque.elegidas.length <= 2;

  return (
    <section aria-labelledby={idTitulo}>
      <TituloSeccion accion={<Cambiar href={hrefCambiar}>Cambiar</Cambiar>}>
        <span id={idTitulo}>{bloque.titulo}</span>
      </TituloSeccion>

      {bloque.elegidas.length > 0 ? (
        <>
          <h3 className="mt-5 text-[15px] font-bold text-guirose-accion">
            Lo que elegiste
          </h3>
          <ul className="mt-3 flex flex-wrap gap-3 sm:gap-4">
            {bloque.elegidas.map((linea) => (
              <Tarjeta key={linea.clave} linea={linea} horizontal={pocas} />
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-5 rounded-2xl bg-guirose-espuma px-4 py-3 text-base text-guirose-texto">
          No elegiste nada en este sistema: todo viene con tu motor.
        </p>
      )}

      <Incluidos items={bloque.incluidos} tresColumnas />
    </section>
  );
}