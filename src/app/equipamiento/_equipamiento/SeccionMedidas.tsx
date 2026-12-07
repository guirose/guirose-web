"use client";

import type {
  GrupoDeMedidas,
  ItemEquipamiento,
} from "@/contenido/equipamiento";
import type { TipoMotor } from "@/contenido/motores";
import { claveDe } from "@/cotizacion/seleccion";
import { FilaExtension, TarjetaMedida, TarjetaOpcional } from "./PiezasMedidas";
import { useSeleccionEquipo } from "./useSeleccionEquipo";

type Props = {
  tipo: TipoMotor;
  modelo: string;
  grupos: GrupoDeMedidas[];
  opcionales: ItemEquipamiento[];
};

export default function SeccionMedidas({
  tipo,
  modelo,
  grupos,
  opcionales,
}: Props) {
  const {
    sel,
    cambiarMedida,
    cambiarExtension,
    quitarTodasLasExtensiones,
    alternarConsultaExtension,
    alternarAgregado,
  } = useSeleccionEquipo(tipo, modelo, grupos, opcionales);

  const conBarra = grupos.filter((g) => g.grupo !== "extension");
  const grupoExtension = grupos.find((g) => g.grupo === "extension");

  return (
    <section
      aria-labelledby="titulo-agregar"
      className="pt-6 pb-8 lg:pt-8 lg:pb-12"
    >
      <h2
        id="titulo-agregar"
        className="text-[28px] font-bold leading-[1.15] tracking-[-0.02em] text-guirose-marino lg:text-[36px]"
      >
        Accesorios que puedes agregar
      </h2>
      <p className="mt-3 max-w-[640px] text-lg text-guirose-texto">
        Elige la medida de lo que necesita tu motor y suma lo que quieras. Si
        tienes dudas, tu asesor te ayuda por WhatsApp.
      </p>

      {/* accesorios de una sola medida (barra) y opcionales (botón) */}
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {conBarra.map((g) => (
          <TarjetaMedida
            key={g.grupo}
            grupo={g}
            valor={sel.medidas[g.grupo]}
            onCambiar={(valor) => cambiarMedida(g.grupo, valor)}
          />
        ))}

        {opcionales.map((o) => (
          <TarjetaOpcional
            key={o.descripcion}
            item={o}
            agregado={sel.agregados.includes(claveDe(o))}
            onAlternar={() => alternarAgregado(claveDe(o))}
          />
        ))}
      </div>

      {/* extensión de arnés con varias medidas y cantidad */}
      {grupoExtension && (
        <FilaExtension
          grupo={grupoExtension}
          cantidades={sel.extensiones}
          consultar={sel.extConsultar}
          onCambiar={cambiarExtension}
          onAlternarConsulta={alternarConsultaExtension}
          onQuitarTodo={quitarTodasLasExtensiones}
        />
      )}
    </section>
  );
}
