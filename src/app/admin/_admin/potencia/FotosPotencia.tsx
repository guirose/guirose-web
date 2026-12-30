"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import { fotoStorage } from "@/contenido/fotos";
import { RUBRO_PESCA } from "@/contenido/fotosLancha.mjs";
import { REGLAS, type CualFoto, type LugarFoto } from "@/panel/fotosPotencia";
import type { FotoDelModelo } from "@/panel/modelo";
import { siglaTipo } from "@/panel/modelos";
import {
  mandosDe,
  type FilaPotencia,
  type FotoDeRubro,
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

export type Pestanas = Partial<Record<Mando, number>>; // el rubro elegido

function notaDeRubro(r: FotoDeRubro): string {
  const uso =
    r.modelos.length > 0
      ? `La usa: ${r.modelos.join(", ")}.`
      : "Ningún modelo de este mando se ofrece en este rubro.";
  if (!r.activo)
    return `${uso} El rubro está apagado: se verá cuando lo enciendas.`;
  return r.foto === null && r.slug !== RUBRO_PESCA
    ? `${uso} Mientras falte, la web muestra solo el motor.`
    : uso;
}

type PropsPotencia = {
  fila: FilaPotencia;
  subiendo: LugarFoto | null;
  bloqueado: boolean;
  sinGuardar: boolean;
  pestanas: Pestanas;
  alCambiarPestana: (mando: Mando, rubro: number) => void;
  alSubir: (lugar: LugarFoto, archivo: File) => void;
  alQuitar: (lugar: LugarFoto) => void;
};

export default function FotosPotencia({
  fila,
  subiendo,
  bloqueado,
  sinGuardar,
  pestanas,
  alCambiarPestana,
  alSubir,
  alQuitar,
}: PropsPotencia) {
  useFrenarSoltar();

  // Lo que comparten los dos recuadros de un mando
  const recuadro = (lugar: LugarFoto) => ({
    cual: lugar.cual,
    grupo: NOMBRE_MANDO[lugar.mando],
    enPareja: true,
    enCurso: subiendo?.mando === lugar.mando && subiendo.cual === lugar.cual,
    inactivo: bloqueado || sinGuardar,
    alSubir: (archivo: File) => alSubir(lugar, archivo),
    alQuitar: () => alQuitar(lugar),
  });

  return (
    <Tarjeta
      titulo={`Fotos de ${fila.hp} HP`}
      ayuda="La foto en la embarcación cambia según el rubro: el cliente ve la de la actividad que eligió. Los modelos usan las fotos de su mando, salvo que tengan una propia del motor."
    >
      {mandosDe(fila).map((mando) => {
        const modelos = fila.modelos
          .filter((m) => m.mando === mando && m.estado !== "archivado")
          .map((m) => m.codigo);
        const { foto, lanchas } = fila.fotos[mando];
        const rubro =
          lanchas.find((l) => l.id === pestanas[mando]) ?? lanchas[0];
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
              <Casillero
                {...recuadro({ mando, cual: "motor" })}
                cargada={foto}
                respaldo={imagenDelSitio(fila.tipo, fila.hp)}
                textoRespaldo="La del sitio"
                nota={
                  lanchas.length > 1 ? "La misma para todos los rubros." : ""
                }
              />
              {rubro && (
                <Casillero
                  {...recuadro({ mando, cual: "lancha", rubro })}
                  cargada={rubro.foto}
                  vacio={`Falta la foto de ${rubro.nombre.toLowerCase()}. Arrástrala aquí`}
                  nota={notaDeRubro(rubro)}
                  pestanas={
                    <PestanasRubro
                      lanchas={lanchas}
                      elegido={rubro.id}
                      bloqueado={bloqueado}
                      alElegir={(id) => alCambiarPestana(mando, id)}
                    />
                  }
                />
              )}
            </div>
          </section>
        );
      })}
      <PieDeFotos sinGuardar={sinGuardar} />
    </Tarjeta>
  );
}

type PropsPestanas = {
  lanchas: FotoDeRubro[];
  elegido: number;
  bloqueado: boolean;
  alElegir: (rubro: number) => void;
};

// Verde: tiene foto. Ámbar: falta. Gris: falta, pero el rubro está apagado
function PestanasRubro({
  lanchas,
  elegido,
  bloqueado,
  alElegir,
}: PropsPestanas) {
  const grupo = useId();
  return (
    <div
      role="radiogroup"
      aria-label="Rubro de la foto"
      className={`grid gap-1 rounded-xl bg-[#EAF1F8] p-1 ${
        lanchas.length > 1 ? "grid-cols-2" : ""
      }`}
    >
      {lanchas.map((l) => (
        <label
          key={l.id}
          className="flex min-h-11 cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-[9px] px-1.5 text-[13px] leading-tight font-medium text-[#3D4F63] transition-colors duration-150 select-none has-checked:bg-white has-checked:font-semibold has-checked:text-[#0059B8] has-checked:shadow-[0_1px_3px_rgba(8,43,76,0.18)] has-disabled:cursor-not-allowed has-focus-visible:outline-3 has-focus-visible:outline-guirose-azul"
        >
          <input
            type="radio"
            name={grupo}
            checked={l.id === elegido}
            disabled={bloqueado}
            onChange={() => alElegir(l.id)}
            className="sr-only"
          />
          <span
            aria-hidden="true"
            className={`size-[9px] shrink-0 rounded-full ${
              l.foto
                ? "bg-[#1A9A5B]"
                : l.activo
                  ? "bg-[#D98A00]"
                  : "bg-[#A9B8C8]"
            }`}
          />
          {l.nombre}
          <span className="sr-only">{l.foto ? ", con foto" : ", falta"}</span>
        </label>
      ))}
    </div>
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
  vacio?: string; // lo que dice el recuadro cuando no hay foto
  nota?: string;
  pestanas?: ReactNode; // van en lugar de la etiqueta de estado
  enPareja?: boolean;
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
  vacio = "Arrastra la foto aquí",
  nota,
  pestanas,
  enPareja = false,
  enCurso,
  inactivo,
  alSubir,
  alQuitar,
}: PropsCasillero) {
  const campo = useRef<HTMLInputElement>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [encima, setEncima] = useState(false);

  const direccion = fotoStorage(cargada) ?? respaldo;
  const imagen = direccion === fallo ? undefined : direccion;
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
        enPareja ? "sm:row-span-5 sm:grid sm:grid-rows-subgrid" : ""
      } ${
        encima
          ? "border-guirose-accion bg-guirose-espuma ring-3 ring-guirose-azul/25"
          : cargada
            ? "border-guirose-espuma-fuerte bg-white"
            : "border-dashed border-[#B9D3EE] bg-white"
      }`}
    >
      <h4 className="text-[16px] font-bold">{titulo}</h4>
      {pestanas ?? (
        <span
          className={`inline-flex h-[26px] items-center self-start rounded-full px-2.5 text-[13px] font-semibold sm:justify-self-start ${etiqueta.color}`}
        >
          {etiqueta.texto}
        </span>
      )}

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
            onError={() => setFallo(imagen)}
            className={cual === "motor" ? "object-contain p-3" : "object-cover"}
          />
        ) : (
          <p className="absolute inset-0 grid place-items-center px-5 text-center text-[14px] text-[#3D4F63]">
            {cargada ? "No se pudo mostrar la foto" : vacio}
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
        {nota && <span className="mb-1.5 block text-[#3D4F63]">{nota}</span>}
        {TEXTOS[cual].ayuda}
      </p>
    </div>
  );
}