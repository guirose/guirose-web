"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import Image from "next/image";
import { fotoStorage } from "@/contenido/fotos";
import { REGLAS, type CualFoto } from "@/panel/fotosPotencia";
import { siglaTipo } from "@/panel/modelos";
import type { FilaPotencia } from "@/panel/potencias";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "../precios/clases";
import { Tarjeta } from "../editar/piezasEditor";

type Props = {
  fila: FilaPotencia;
  subiendo: CualFoto | null;
  bloqueado: boolean;
  sinGuardar: boolean;
  alSubir: (cual: CualFoto, archivo: File) => void;
  alQuitar: (cual: CualFoto) => void;
};

const TEXTOS: Record<CualFoto, { titulo: string; ayuda: string }> = {
  motor: {
    titulo: "Foto 1: el motor",
    ayuda:
      "PNG o WebP con fondo transparente, de 500 px o más. Una JPG no sirve aquí porque no guarda la transparencia.",
  },
  lancha: {
    titulo: "Foto 2: en la lancha",
    ayuda:
      "JPG o WebP horizontal, parecida a 4:3, de 800 x 500 px o más. Mientras falte, la ficha muestra solo la foto 1 y no alterna.",
  },
};

const traeArchivo = (e: { dataTransfer: DataTransfer | null }) =>
  e.dataTransfer?.types.includes("Files") ?? false;

export default function FotosPotencia(p: Props) {
  // Si la foto cae fuera de un recuadro, el navegador la abriría y se perdería la pantalla
  useEffect(() => {
    const frenar = (e: globalThis.DragEvent) => {
      if (traeArchivo(e)) e.preventDefault();
    };
    window.addEventListener("dragover", frenar);
    window.addEventListener("drop", frenar);
    return () => {
      window.removeEventListener("dragover", frenar);
      window.removeEventListener("drop", frenar);
    };
  }, []);

  return (
    <Tarjeta
      titulo="Fotos de la ficha"
      ayuda={`La ficha de cada modelo alterna estas dos fotos. Las usan todos los modelos de ${p.fila.hp} HP que no tengan fotos propias.`}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {/* al cambiar la foto, el casillero empieza de cero */}
        <Casillero key={`motor-${p.fila.foto}`} cual="motor" {...p} />
        <Casillero key={`lancha-${p.fila.fotoLancha}`} cual="lancha" {...p} />
      </div>
      <p className="text-[13px] leading-snug text-[#4B5D70]">
        {p.sinGuardar
          ? "Guarda o descarta los cambios para poder cambiar las fotos."
          : "Arrastra cada foto a su recuadro o usa el botón. Se guardan al instante. El panel las achica solo para que la web cargue rápido."}
      </p>
    </Tarjeta>
  );
}

function Casillero({
  cual,
  fila,
  subiendo,
  bloqueado,
  sinGuardar,
  alSubir,
  alQuitar,
}: Props & { cual: CualFoto }) {
  const campo = useRef<HTMLInputElement>(null);
  const [fallo, setFallo] = useState(false);
  const [encima, setEncima] = useState(false);
  const { titulo, ayuda } = TEXTOS[cual];

  const cargada = fotoStorage(cual === "motor" ? fila.foto : fila.fotoLancha);
  // Sin foto 1 cargada, la web usa la imagen que ya viene con el sitio
  const delSitio =
    cual === "motor"
      ? `/imagenes/${siglaTipo(fila.tipo)}/${fila.hp}-hp.png`
      : undefined;
  const imagen = fallo ? undefined : (cargada ?? delSitio);
  const enCurso = subiendo === cual;
  const inactivo = bloqueado || sinGuardar;

  function alArrastrar(e: DragEvent) {
    if (!traeArchivo(e)) return;
    e.preventDefault(); // sin esto el navegador no deja soltar aquí
    e.dataTransfer.dropEffect = inactivo ? "none" : "copy";
    setEncima(!inactivo);
  }

  function alSalir(e: DragEvent) {
    // pasar por encima de un botón de adentro no cuenta como salir
    if (!e.currentTarget.contains(e.relatedTarget as Node | null))
      setEncima(false);
  }

  function alSoltar(e: DragEvent) {
    e.preventDefault();
    setEncima(false);
    const archivo = e.dataTransfer.files[0];
    if (archivo && !inactivo) alSubir(cual, archivo);
  }

  const etiqueta = cargada
    ? { texto: "Cargada", color: "bg-[#E3F3EA] text-[#0F6B40]" }
    : imagen
      ? { texto: "La del sitio", color: "bg-guirose-espuma text-[#0B4F8A]" }
      : { texto: "Falta", color: "bg-[#FFF4DB] text-[#5C3B00]" };

  return (
    <div
      role="group"
      aria-label={titulo}
      onDragOver={alArrastrar}
      onDragLeave={alSalir}
      onDrop={alSoltar}
      className={`flex flex-col gap-3 rounded-[14px] border p-4 transition-colors duration-150 ${
        encima
          ? "border-guirose-accion bg-guirose-espuma ring-3 ring-guirose-azul/25"
          : cargada
            ? "border-guirose-espuma-fuerte"
            : "border-dashed border-[#B9D3EE] bg-[#FBFDFF]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[16px] font-bold">{titulo}</h3>
        <span
          className={`inline-flex h-[26px] items-center rounded-full px-2.5 text-[13px] font-semibold ${etiqueta.color}`}
        >
          {etiqueta.texto}
        </span>
      </div>

      <div
        className={`relative aspect-4/3 overflow-hidden rounded-xl ${
          cual === "motor" && imagen
            ? "bg-[repeating-conic-gradient(#E3ECF5_0_25%,#fff_0_50%)] bg-[length:16px_16px]"
            : "bg-guirose-espuma"
        }`}
      >
        {imagen ? (
          <Image
            src={imagen}
            alt={`${titulo}, ${fila.hp} HP`}
            fill
            sizes="(min-width: 640px) 360px, 90vw"
            onError={() => setFallo(true)}
            className={cual === "motor" ? "object-contain p-3" : "object-cover"}
          />
        ) : (
          <p className="absolute inset-0 grid place-items-center text-[14px] text-[#3D4F63]">
            {cargada ? "No se pudo mostrar la foto" : "Arrastra la foto aquí"}
          </p>
        )}
        {encima && (
          <p className="absolute inset-0 grid place-items-center bg-white/85 text-[15px] font-semibold text-guirose-accion">
            Suelta la foto aquí
          </p>
        )}
        {enCurso && (
          <p
            role="status"
            className="absolute inset-0 grid place-items-center bg-white/85 text-[14px] font-semibold text-guirose-marino"
          >
            Subiendo foto…
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={campo}
          type="file"
          accept={REGLAS[cual].acepta.join(",")}
          aria-label={`Elegir ${titulo.toLowerCase()}`}
          tabIndex={-1}
          className="sr-only"
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            e.target.value = ""; // permite volver a elegir el mismo archivo
            if (archivo) alSubir(cual, archivo);
          }}
        />
        <button
          type="button"
          disabled={inactivo}
          onClick={() => campo.current?.click()}
          className={cargada ? BOTON_SECUNDARIO : BOTON_PRINCIPAL}
        >
          {cargada ? "Cambiar foto" : "Subir foto"}
          <span className="sr-only"> {cual === "motor" ? "1" : "2"}</span>
        </button>
        {cargada && (
          <button
            type="button"
            disabled={inactivo}
            onClick={() => alQuitar(cual)}
            className="inline-flex min-h-12 touch-manipulation items-center px-2.5 text-[15px] font-semibold text-guirose-accion underline disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
          >
            Quitar<span className="sr-only"> {titulo.toLowerCase()}</span>
          </button>
        )}
      </div>
      <p className="text-[13px] leading-snug text-[#4B5D70]">{ayuda}</p>
    </div>
  );
}