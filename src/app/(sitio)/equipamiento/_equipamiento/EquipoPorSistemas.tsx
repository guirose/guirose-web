"use client";

import Image from "next/image";
import type {
  EquipamientoPorSistema,
  GrupoDeMedidas,
  ItemEquipamiento,
} from "@/contenido/equipamiento";
import type { TipoMotor } from "@/contenido/motores";
import { ruta } from "@/ruta";
import Incluidos from "./Incluidos";
import { TarjetaMedida } from "./PiezasMedidas";
import { PanelVivo } from "./ResumenVivo";
import SeccionSistema from "./SeccionSistema";
import { useSeleccionEquipo } from "./useSeleccionEquipo";

// Datos del motor elegido, los arma la página
export type DatosMotor = {
  nombre: string; // Mercury SeaPro 115 HP
  codigo: string; // 115EXLPT
  rasgos: string[]; // Control remoto, Cola extra larga 25″…
  foto: string;
  hrefCambiar: string;
};

type Props = {
  tipo: TipoMotor;
  modelo: string;
  motor: DatosMotor;
  grupos: GrupoDeMedidas[]; // todas las medidas del modelo
  opcionales: ItemEquipamiento[]; // todos los opcionales del modelo
  porSistema: EquipamientoPorSistema;
};

// Nombre corto para el botón: "Sistema de control" -> "Control"
const etiquetaDe = (titulo: string) => {
  const corto = titulo.replace(/^Sistema (de )?/, "");
  return corto.charAt(0).toUpperCase() + corto.slice(1);
};

function TarjetaMotor({ motor }: { motor: DatosMotor }) {
  return (
    <article className="flex items-center gap-4 rounded-2xl border border-guirose-espuma-fuerte bg-white p-4">
      <div className="relative h-24 w-24 shrink-0 rounded-xl bg-guirose-espuma sm:h-[120px] sm:w-[120px]">
        <Image
          src={motor.foto}
          alt={`Motor ${motor.nombre}`}
          fill
          sizes="120px"
          className="object-contain p-2 mix-blend-multiply"
        />
      </div>
      <div className="min-w-0">
        <h3 className="text-xl leading-tight font-bold text-guirose-marino">
          {motor.nombre} - {motor.codigo}
        </h3>
        <p className="mt-1 text-[15px] leading-snug text-guirose-texto">
          {motor.rasgos.join(" - ")}
        </p>
        <a
          href={motor.hrefCambiar}
          className="mt-2 inline-flex min-h-11 items-center text-base font-semibold text-guirose-accion hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
        >
          Cambiar motor
        </a>
      </div>
    </article>
  );
}

// La página de equipamiento: el motor y luego un bloque por cada sistema
export default function EquipoPorSistemas({
  tipo,
  modelo,
  motor,
  grupos,
  opcionales,
  porSistema,
}: Props) {
  const seleccion = useSeleccionEquipo(tipo, modelo, grupos, opcionales);
  const { motor: delMotor, sistemas } = porSistema;

  return (
    <div className="pb-8 lg:pb-12">
      <h2 className="pt-6 text-[28px] font-bold leading-[1.15] tracking-[-0.02em] text-guirose-marino lg:pt-8 lg:text-[36px]">
        Arma tu equipo por sistemas
      </h2>
      <p className="mt-3 max-w-[640px] text-lg text-guirose-texto">
        En cada sistema ves lo que GUIROSE incluye y eliges lo que falta. Si
        tienes dudas, tu asesor te ayuda por WhatsApp.
      </p>

      <div className="mt-6 xl:grid xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-10">
        <div className="min-w-0">
          <div
            id="medidas-motor"
            className="scroll-mt-40 grid gap-4 lg:grid-cols-2 xl:grid-cols-1"
          >
            <TarjetaMotor motor={motor} />
            {delMotor.medidas.map((g) => (
              <TarjetaMedida
                key={g.grupo}
                horizontal
                grupo={g}
                valor={seleccion.sel.medidas[g.grupo]}
                onCambiar={(valor) => seleccion.cambiarMedida(g.grupo, valor)}
              />
            ))}
          </div>
          {delMotor.incluidos.length > 0 && (
            <h3 className="mt-6 text-xl font-bold text-guirose-marino">
              También viene con tu motor
            </h3>
          )}
          <Incluidos items={delMotor.incluidos} />

          {sistemas.length > 1 && (
            <nav
              aria-label="Ir a un sistema"
              className="mt-6 flex flex-wrap items-center gap-2"
            >
              <span className="text-base font-semibold text-guirose-texto">
                Ir a:
              </span>
              {sistemas.map((s) => (
                <a
                  key={s.sistema}
                  href={`#sistema-${s.sistema}`}
                  className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-guirose-borde bg-white px-4 text-[15px] font-semibold text-guirose-marino transition duration-150 ease-out hover:border-guirose-accion focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
                >
                  {etiquetaDe(s.titulo)}
                </a>
              ))}
            </nav>
          )}

          {sistemas.map((bloque) => (
            <SeccionSistema
              key={bloque.sistema}
              bloque={bloque}
              seleccion={seleccion}
            />
          ))}
        </div>
        <PanelVivo
          tipo={tipo}
          modelo={modelo}
          hrefDatos={ruta("/cotizacion/datos")}
        />
      </div>
    </div>
  );
}