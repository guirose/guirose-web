"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import Image from "next/image";
import { fotoStorage } from "@/contenido/fotos";
import { REGLAS, type CualFoto, type LugarFoto } from "@/panel/fotosPotencia";
import type { FotoDelModelo } from "@/panel/modelo";
import { siglaTipo } from "@/panel/modelos";
import {
  mandosDe,
  type FilaPotencia,
  type Mando,
  type TipoPotencia,
} from "@/panel/potencias";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "../precios/clases";
import { Tarjeta } from "../editar/piezasEditor";

export const NOMBRE_MANDO: Record<Mando, string> = {
  popero: "Mando popero",
  remoto: "Control remoto",
};

const TEXTOS: Record<CualFoto, { titulo: string; ayuda: string }> = {
  motor: {
    titulo: "Foto 1: el motor",
    ayuda:
      "PNG o WebP con fondo transparente, de 500 px o más. Una JPG no sirve aquí porque no guarda la transparencia.",
  },
  lancha: {
    titulo: "Foto 2: en la embarcación",
    ayuda:
      "JPG o WebP horizontal, de 800 x 500 px o más. Sale en la ficha y al elegir el mando.",
  },
};

export const VERDE = "bg-[#E3F3EA] text-[#0F6B40]";
export const CELESTE = "bg-guirose-espuma text-[#0B4F8A]";
export const AMBAR = "bg-[#FFF4DB] text-[#5C3B00]";

export const traeArchivo = (e: { dataTransfer: DataTransfer | null }) =>
  e.dataTransfer?.types.includes("Files") ?? false;

// Si la foto cae fuera de un recuadro, el navegador la abriría y se perdería la pantalla
export function useFrenarSoltar() {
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
}

const imagenDelSitio = (tipo: TipoPotencia, hp: number) =>
  `/imagenes/${siglaTipo(tipo)}/${hp}-hp.png`;

// ---------- Panel de Potencias: dos fotos por cada mando ----------

type PropsPotencia = {
  fila: FilaPotencia;
  subiendo: LugarFoto | null;
  bloqueado: boolean;
  sinGuardar: boolean;
  alSubir: (lugar: LugarFoto, archivo: File) => void;
  alQuitar: (lugar: LugarFoto) => void;
};

export default function FotosPotencia({
  fila,
  subiendo,
  bloqueado,
  sinGuardar,
  alSubir,
  alQuitar,
}: PropsPotencia) {
  useFrenarSoltar();

  // Lo que comparten los dos recuadros de un mando
  const recuadro = (mando: Mando, cual: CualFoto) => ({
    cual,
    grupo: NOMBRE_MANDO[mando],
    cargada: fila.fotos[mando][cual === "motor" ? "foto" : "fotoLancha"],
    enCurso: subiendo?.mando === mando && subiendo.cual === cual,
    inactivo: bloqueado || sinGuardar,
    alSubir: (archivo: File) => alSubir({ mando, cual }, archivo),
    alQuitar: () => alQuitar({ mando, cual }),
  });

  return (
    <Tarjeta
      titulo={`Fotos de ${fila.hp} HP`}
      ayuda="Cada mando tiene sus dos fotos. Los modelos usan las de su mando, salvo que tengan una foto propia del motor."
    >
      {mandosDe(fila).map((mando) => {
        const modelos = fila.modelos
          .filter((m) => m.mando === mando && m.estado !== "archivado")
          .map((m) => m.codigo);
        const { foto, fotoLancha } = fila.fotos[mando];
        return (
          <section
            key={mando}
            aria-labelledby={`fotos-${mando}`}
            className="flex flex-col gap-3 rounded-2xl border border-guirose-espuma-fuerte bg-[#F9FCFF] p-4"
          >
            <div>
              <h3 id={`fotos-${mando}`} className="text-[17px] font-bold">
                {NOMBRE_MANDO[mando]}
              </h3>
              <p className="text-[14px] text-[#4B5D70]">
                {modelos.length > 0
                  ? `Lo usan: ${modelos.join(", ")}`
                  : "Todavía no tiene modelos con este mando."}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {/* al cambiar la foto, el casillero empieza de cero */}
              <Casillero
                key={`motor-${foto}`}
                {...recuadro(mando, "motor")}
                respaldo={imagenDelSitio(fila.tipo, fila.hp)}
                textoRespaldo="La del sitio"
              />
              <Casillero
                key={`lancha-${fotoLancha}`}
                {...recuadro(mando, "lancha")}
              />
            </div>
          </section>
        );
      })}
      <PieDeFotos sinGuardar={sinGuardar} />
    </Tarjeta>
  );
}

// ---------- Editar un modelo: solo la foto del motor, y es opcional ----------

type PropsPropia = {
  foto: FotoDelModelo;
  subiendo: boolean;
  bloqueado: boolean;
  sinGuardar: boolean;
  alSubir: (archivo: File) => void;
  alQuitar: () => void;
};

export function FotoPropia({
  foto,
  subiendo,
  bloqueado,
  sinGuardar,
  alSubir,
  alQuitar,
}: PropsPropia) {
  useFrenarSoltar();
  const mando = NOMBRE_MANDO[foto.mando].toLowerCase();
  const deSuMando = fotoStorage(foto.deSuMando);

  return (
    <Tarjeta
      titulo="Foto propia del motor (opcional)"
      ayuda={`Si no subes nada, este modelo usa la foto de ${foto.hp} HP con ${mando}. Sube una propia solo si se ve distinto, por ejemplo por una cola más larga. La foto en la embarcación siempre es la de su mando y se cambia en Potencias.`}
    >
      <div className="sm:max-w-[380px]">
        <Casillero
          key={foto.propia}
          cual="motor"
          grupo="Foto propia"
          titulo="El motor"
          opcional
          cargada={foto.propia}
          respaldo={deSuMando ?? imagenDelSitio(foto.tipo, foto.hp)}
          textoRespaldo={deSuMando ? "La de su mando" : "La del sitio"}
          enCurso={subiendo}
          inactivo={bloqueado || sinGuardar}
          alSubir={alSubir}
          alQuitar={alQuitar}
        />
      </div>
      <PieDeFotos sinGuardar={sinGuardar} />
    </Tarjeta>
  );
}

// ---------- Piezas que usan las dos pantallas ----------

function PieDeFotos({ sinGuardar }: { sinGuardar: boolean }) {
  return (
    <p className="text-[13px] leading-snug text-[#4B5D70]">
      {sinGuardar
        ? "Guarda o descarta los cambios para poder cambiar las fotos."
        : "Arrastra la foto a su recuadro o usa el botón. Se guarda al instante. El panel la achica solo para que la web cargue rápido."}
    </p>
  );
}

type PropsCasillero = {
  cual: CualFoto;
  grupo: string; // para que un lector de pantalla distinga los recuadros
  titulo?: string;
  opcional?: boolean;
  cargada: string | null; // la ruta guardada en la base
  respaldo?: string; // la dirección de la imagen que se usa si no hay una cargada
  textoRespaldo?: string;
  enCurso: boolean;
  inactivo: boolean;
  alSubir: (archivo: File) => void;
  alQuitar: () => void;
};

function Casillero({
  cual,
  grupo,
  titulo = TEXTOS[cual].titulo,
  opcional = false,
  cargada,
  respaldo,
  textoRespaldo,
  enCurso,
  inactivo,
  alSubir,
  alQuitar,
}: PropsCasillero) {
  const campo = useRef<HTMLInputElement>(null);
  const [fallo, setFallo] = useState(false);
  const [encima, setEncima] = useState(false);

  const imagen = fallo ? undefined : (fotoStorage(cargada) ?? respaldo);
  const nombre = `${grupo}, ${titulo.toLowerCase()}`;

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
    if (archivo && !inactivo) alSubir(archivo);
  }

  const etiqueta = cargada
    ? { texto: opcional ? "Propia" : "Cargada", color: VERDE }
    : imagen
      ? { texto: textoRespaldo, color: CELESTE }
      : { texto: "Falta", color: AMBAR };

  return (
    <div
      role="group"
      aria-label={nombre}
      onDragOver={alArrastrar}
      onDragLeave={alSalir}
      onDrop={alSoltar}
      className={`flex flex-col gap-3 rounded-[14px] border p-4 transition-colors duration-150 ${
        encima
          ? "border-guirose-accion bg-guirose-espuma ring-3 ring-guirose-azul/25"
          : cargada
            ? "border-guirose-espuma-fuerte bg-white"
            : "border-dashed border-[#B9D3EE] bg-white"
      }`}
    >
      <div className="flex flex-col items-start gap-1.5">
        <h4 className="text-[16px] font-bold">{titulo}</h4>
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
            alt={nombre}
            fill
            draggable={false}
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
          aria-label={`Elegir archivo: ${nombre}`}
          tabIndex={-1}
          className="sr-only"
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            e.target.value = ""; // permite volver a elegir el mismo archivo
            if (archivo) alSubir(archivo);
          }}
        />
        <button
          type="button"
          disabled={inactivo}
          onClick={() => campo.current?.click()}
          className={cargada || opcional ? BOTON_SECUNDARIO : BOTON_PRINCIPAL}
        >
          {cargada
            ? "Cambiar foto"
            : opcional
              ? "Subir foto propia"
              : "Subir foto"}
          <span className="sr-only"> ({nombre})</span>
        </button>
        {cargada && (
          <button
            type="button"
            disabled={inactivo}
            onClick={alQuitar}
            className="inline-flex min-h-12 touch-manipulation items-center px-2.5 text-[15px] font-semibold text-guirose-accion underline disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
          >
            {opcional ? "Quitar foto propia" : "Quitar"}
            <span className="sr-only"> ({nombre})</span>
          </button>
        )}
      </div>
      <p className="text-[13px] leading-snug text-[#4B5D70]">
        {TEXTOS[cual].ayuda}
      </p>
    </div>
  );
}