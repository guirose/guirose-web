"use client";

import { useRef, useState, type DragEvent } from "react";
import Image from "next/image";
import { REGLAS } from "@/panel/fotosPotencia";
import { Tarjeta } from "../editar/piezasEditor";
import {
  AMBAR,
  CELESTE,
  traeArchivo,
  useFrenarSoltar,
  VERDE,
} from "../potencia/FotosPotencia";
import { BOTON_SECUNDARIO } from "../precios/clases";

export type EstadoFoto = "falta" | "sitio" | "cargada" | "lista";

const ETIQUETAS: Record<EstadoFoto, { texto: string; color: string }> = {
  falta: { texto: "Sin foto", color: AMBAR },
  sitio: { texto: "La del sitio", color: CELESTE },
  cargada: { texto: "Cargada", color: VERDE },
  lista: { texto: "Lista para subir", color: AMBAR },
};

type Props = {
  esNuevo: boolean;
  imagen?: string;
  estado: EstadoFoto;
  hayDelSitio: boolean;
  trabajando: string | null;
  bloqueado: boolean;
  sinGuardar: boolean;
  error: string | null;
  alElegir: (archivo: File) => void;
  alQuitar: () => void;
};

export default function TarjetaFoto({
  esNuevo,
  imagen,
  estado,
  hayDelSitio,
  trabajando,
  bloqueado,
  sinGuardar,
  error,
  alElegir,
  alQuitar,
}: Props) {
  useFrenarSoltar();
  const campo = useRef<HTMLInputElement>(null);
  const [encima, setEncima] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null); // la dirección que no cargó

  const inactivo = bloqueado || sinGuardar || trabajando !== null;
  const propia = estado === "cargada" || estado === "lista";
  const seVe = imagen !== undefined && imagen !== fallo;
  const etiqueta = ETIQUETAS[estado];

  function alArrastrar(e: DragEvent) {
    if (!traeArchivo(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = inactivo ? "none" : "copy";
    setEncima(!inactivo);
  }

  function alSalir(e: DragEvent) {
    // pasar por encima de algo de adentro no cuenta como salir
    if (!e.currentTarget.contains(e.relatedTarget as Node | null))
      setEncima(false);
  }

  function alSoltar(e: DragEvent) {
    e.preventDefault();
    setEncima(false);
    const archivo = e.dataTransfer.files[0];
    if (archivo && !inactivo) alElegir(archivo);
  }

  const pie = esNuevo
    ? estado === "lista"
      ? "Se sube al pulsar «Crear accesorio»."
      : "Arrastra la foto al recuadro o usa el botón."
    : sinGuardar
      ? "Guarda o descarta los cambios para poder cambiar la foto."
      : estado === "cargada"
        ? hayDelSitio
          ? "Si la quitas, vuelve la foto del sitio."
          : "Si la quitas, el cliente verá un ícono de caja."
        : "Arrastra la foto al recuadro o usa el botón. Se guarda al instante y el panel la achica solo.";

  return (
    <Tarjeta
      titulo="Foto del accesorio"
      ayuda={
        esNuevo
          ? "Opcional. Puedes crear el accesorio sin foto y subirla después."
          : "Sale en la web al elegir el equipamiento y en la hoja de accesorios del PDF."
      }
    >
      <div
        role="group"
        aria-label="Foto del accesorio"
        onDragOver={alArrastrar}
        onDragLeave={alSalir}
        onDrop={alSoltar}
        className="grid items-center gap-5 sm:grid-cols-[280px_minmax(0,1fr)]"
      >
        <div
          className={`relative aspect-4/3 overflow-hidden rounded-xl border transition-colors duration-150 ${
            encima
              ? "border-guirose-accion ring-3 ring-guirose-azul/25"
              : seVe
                ? "border-guirose-espuma-fuerte"
                : "border-dashed border-[#B9D3EE]"
          } ${
            seVe
              ? "bg-[repeating-conic-gradient(#E3ECF5_0_25%,#fff_0_50%)] bg-[length:16px_16px]"
              : "bg-guirose-espuma"
          }`}
        >
          {seVe ? (
            <Image
              src={imagen}
              alt="Foto actual del accesorio"
              fill
              draggable={false}
              sizes="280px"
              onError={() => setFallo(imagen)}
              className="object-contain p-3"
            />
          ) : (
            <p className="absolute inset-0 grid place-items-center px-3 text-center text-[14px] text-[#3D4F63]">
              {propia ? "No se pudo mostrar la foto" : "Arrastra la foto aquí"}
            </p>
          )}
          {encima && (
            <p className="absolute inset-0 grid place-items-center bg-white/85 text-[15px] font-semibold text-guirose-accion">
              Suelta la foto aquí
            </p>
          )}
          {trabajando && (
            <p
              role="status"
              className="absolute inset-0 grid place-items-center bg-white/85 text-[14px] font-semibold text-guirose-marino"
            >
              {trabajando}
            </p>
          )}
        </div>

        <div className="flex flex-col items-start gap-3">
          <span
            className={`inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold ${etiqueta.color}`}
          >
            {etiqueta.texto}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={campo}
              type="file"
              accept={REGLAS.motor.acepta.join(",")}
              aria-label="Elegir la foto del accesorio"
              tabIndex={-1}
              className="sr-only"
              onChange={(e) => {
                const archivo = e.target.files?.[0];
                e.target.value = ""; // permite volver a elegir el mismo archivo
                if (archivo) alElegir(archivo);
              }}
            />
            <button
              type="button"
              disabled={inactivo}
              onClick={() => campo.current?.click()}
              className={BOTON_SECUNDARIO}
            >
              {estado === "lista"
                ? "Elegir otra"
                : estado === "cargada"
                  ? "Cambiar foto"
                  : "Subir foto"}
            </button>
            {propia && (
              <button
                type="button"
                disabled={inactivo}
                onClick={alQuitar}
                className="inline-flex min-h-12 touch-manipulation items-center px-2.5 text-[15px] font-semibold text-guirose-accion underline disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
              >
                Quitar<span className="sr-only"> la foto</span>
              </button>
            )}
          </div>
          <p className="text-[14px] leading-snug text-[#4B5D70]">
            PNG o WebP con fondo transparente, de 500 px o más.
          </p>
          {error && (
            <p
              role="alert"
              className="text-[14px] leading-snug font-semibold text-[#B3261E]"
            >
              {error}
            </p>
          )}
        </div>
      </div>
      <p className="text-[13px] leading-snug text-[#4B5D70]">{pie}</p>
    </Tarjeta>
  );
}