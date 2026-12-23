import type { BloqueSistema } from "@/contenido/equipamiento";
import { claveDe, SIN } from "@/cotizacion/seleccion";
import Incluidos from "./Incluidos";
import { FilaExtension, TarjetaEleccion, TarjetaMedida, TarjetaOpcional } from "./PiezasMedidas";
import type { useSeleccionEquipo } from "./useSeleccionEquipo";

type Seleccion = ReturnType<typeof useSeleccionEquipo>;

type Props = {
  bloque: BloqueSistema;
  seleccion: Seleccion;
};

const plural = (n: number, uno: string, varios: string) =>
  `${n} ${n === 1 ? uno : varios}`;

// Un sistema del motor: lo incluido, lo necesario y luego lo que se elige
export default function SeccionSistema({ bloque, seleccion }: Props) {
  const { sel, cambiarMedida, cambiarExtension } = seleccion;
  const conBarra = bloque.medidas.filter((g) => g.grupo !== "extension");
  const extension = bloque.medidas.find((g) => g.grupo === "extension");
  const hayQueElegir =
    conBarra.length > 0 ||
    bloque.opcionales.length > 0 ||
    bloque.elegibles.length > 0;
  const idTitulo = `titulo-sistema-${bloque.sistema}`;

  // resumen de la derecha: "1 incluido - 5 necesarios - 3 por elegir"
  const resumen = [
    bloque.incluidos.length > 0 &&
      plural(bloque.incluidos.length, "incluido", "incluidos"),
    bloque.necesarios.length > 0 &&
      plural(bloque.necesarios.length, "necesario", "necesarios"),
    bloque.medidas.length > 0 && `${bloque.medidas.length} por elegir`,
    bloque.opcionales.length + bloque.elegibles.length > 0 &&
      plural(
        bloque.opcionales.length + bloque.elegibles.length,
        "opcional",
        "opcionales",
      ),
  ]
    .filter(Boolean)
    .join(" - ");

  return (
    <section
      id={`sistema-${bloque.sistema}`}
      aria-labelledby={idTitulo}
      className="scroll-mt-28 pt-8 lg:pt-12"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2
          id={idTitulo}
          className="text-[24px] font-bold leading-tight tracking-[-0.01em] text-guirose-marino lg:text-[30px]"
        >
          {bloque.titulo}
        </h2>
        <p className="text-base font-semibold text-guirose-texto">{resumen}</p>
      </div>
      <div
        aria-hidden="true"
        className="relative mt-3 h-0.5 bg-guirose-espuma-fuerte"
      >
        <span className="absolute top-0 left-0 h-0.5 w-24 bg-guirose-accion" />
      </div>

      <Incluidos items={bloque.incluidos} />

      <Incluidos items={bloque.necesarios} necesario />

      {hayQueElegir && (
        <>
          <h3 className="mt-7 mb-4 text-xl font-bold text-guirose-marino">
            {conBarra.length > 0 ? "Elige tu medida" : "Puedes agregar"}
          </h3>
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-1">
            {conBarra.map((g) => (
              <TarjetaMedida
                key={g.grupo}
                horizontal
                grupo={g}
                valor={sel.medidas[g.grupo]}
                onCambiar={(valor) => cambiarMedida(g.grupo, valor)}
              />
            ))}
            {bloque.elegibles.map((g) => (
              <TarjetaEleccion
                key={g.grupo}
                horizontal
                grupo={g}
                valor={sel.medidas[g.grupo] ?? SIN}
                onCambiar={(valor) => cambiarMedida(g.grupo, valor)}
              />
            ))}
            {bloque.opcionales.map((o) => (
              <TarjetaOpcional
                key={o.clave}
                horizontal
                item={o}
                agregado={sel.agregados.includes(claveDe(o))}
                onAlternar={() => seleccion.alternarAgregado(claveDe(o))}
              />
            ))}
          </div>
        </>
      )}

      {extension && (
        <FilaExtension
          grupo={extension}
          cantidades={sel.extensiones}
          consultar={sel.extConsultar}
          onCambiar={cambiarExtension}
          onAlternarConsulta={seleccion.alternarConsultaExtension}
          onQuitarTodo={seleccion.quitarTodasLasExtensiones}
        />
      )}

      {!hayQueElegir && !extension && (
        <p className="mt-4 text-base text-guirose-texto">
          {bloque.necesarios.length > 0
            ? "En este sistema no hay nada que elegir."
            : "En este sistema no hay nada que elegir: todo viene con tu motor."}
        </p>
      )}
    </section>
  );
}
