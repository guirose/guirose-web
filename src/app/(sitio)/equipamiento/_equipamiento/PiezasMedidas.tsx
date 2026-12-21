"use client";

import type { ReactNode } from "react";
import {
  CaretDownIcon,
  CheckIcon,
  MinusIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react/ssr";
import type {
  GrupoDeMedidas,
  GrupoDeOpciones,
  GrupoMedida,
  ItemEquipamiento,
  Material,
} from "@/contenido/equipamiento";
import {
  describirItem,
  detalleBateria,
  etiquetaCompleta,
  etiquetaOpcion,
  marcaCable,
  masGrande,
  metrosOpcion,
  placasBateria,
  tamanoOpcion,
} from "@/contenido/accesorios";
import FotoAccesorio from "./FotoAccesorio";
import { claveDe, CONSULTAR, MAX_CANTIDAD, SIN } from "@/cotizacion/seleccion";

// Frase de ayuda
const AYUDA: Record<GrupoMedida, (g: GrupoDeMedidas) => string> = {
  helice: () => "Elige el paso de tu embarcación.",
  cable: (g) => `Van ${g.opciones[0].cantidad} unidades. Elige marca y largo.`,
  llave: () => "Con interruptor de encendido con llave. Elige su largo.",
  extension: () => "Elige las extensiones que necesitas para tu embarcación.",
  bateria: (g) =>
    `Elige entre ${[...g.opciones]
      .sort(porTamano)
      .map(placasBateria)
      .join(" y ")} placas.`,
};

const ETIQUETA_LISTA: Record<GrupoMedida, string> = {
  helice: "Paso",
  cable: "Largo",
  llave: "Largo",
  extension: "Largo",
  bateria: "Modelo",
};

function porTamano(a: ItemEquipamiento, b: ItemEquipamiento) {
  return tamanoOpcion(a) - tamanoOpcion(b);
}

// texto en cada opción de una lista simple
const textoOpcion = (o: ItemEquipamiento) => {
  const marca = marcaCable(o);
  return marca ? `${marca} - ${etiquetaCompleta(o)}` : etiquetaCompleta(o);
};

const NOMBRE_MATERIAL: Record<Material, string> = {
  aluminio: "Aluminio",
  "acero-inox": "Acero inoxidable",
};

// línea de ayuda bajo la lista (solo la hélice, lo demás ya está en la lista)
function detalleCorto(grupo: GrupoMedida, o: ItemEquipamiento) {
  if (grupo !== "helice") return undefined;
  const aspas = o.descripcion.match(/\((\d+)X[\d.]+X[\d.]+\)/);
  const material = o.material ? NOMBRE_MATERIAL[o.material] : undefined;
  return [material, aspas ? `${aspas[1]} aspas` : undefined]
    .filter(Boolean)
    .join(", ");
}

// Agrupa opciones por marca
function porMarca(opciones: ItemEquipamiento[]) {
  const mapa = new Map<string, ItemEquipamiento[]>();
  for (const o of opciones) {
    const marca = marcaCable(o) ?? "";
    mapa.set(marca, [...(mapa.get(marca) ?? []), o]);
  }
  return [...mapa];
}

// Estilos que comparten todas las tarjetas
const tarjeta =
  "flex flex-col overflow-hidden rounded-[18px] border-[1.5px] border-guirose-espuma-fuerte bg-white";
const fotoGrande = "h-32 w-full bg-guirose-espuma/60 sm:h-36";
const fotoLateral =
  "h-32 w-full bg-guirose-espuma/60 sm:h-37 sm:w-37 sm:rounded-[14px] sm:p-1.5";
const envolturaLateral = "sm:flex sm:shrink-0 sm:items-center sm:py-4 sm:pl-4";
const etiquetaOpcional =
  "absolute top-3 left-3 rounded-full bg-white px-3 py-0.5 text-sm font-semibold text-guirose-accion ring-1 ring-guirose-accion";
const etiquetaPequena =
  "absolute -top-1.5 -left-1.5 rounded-full bg-white px-2.5 py-px text-[13px] font-semibold text-guirose-accion ring-1 ring-guirose-accion";
const barra =
  "h-13 w-full cursor-pointer touch-manipulation appearance-none rounded-xl border-[1.5px] border-guirose-borde bg-white pr-12 pl-4 text-[17px] font-semibold text-guirose-marino transition duration-150 ease-out hover:border-guirose-accion focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";
const botonCantidad =
  "flex h-11 w-11 touch-manipulation select-none items-center justify-center rounded-lg border-[1.5px] border-guirose-borde bg-white text-guirose-marino transition duration-150 ease-out active:scale-[0.95] hover:border-guirose-accion focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul disabled:cursor-not-allowed disabled:opacity-40";
const botonSecundario =
  "inline-flex min-h-11 touch-manipulation select-none items-center gap-2 rounded-[10px] border-[1.5px] border-guirose-borde bg-white px-4 text-[15px] font-semibold text-guirose-marino transition duration-150 ease-out active:scale-[0.97] hover:border-guirose-accion focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul disabled:cursor-not-allowed disabled:opacity-40";

// Botones - [n] + de una medida
function Cantidad({
  valor,
  nombre,
  bloqueado,
  onCambiar,
}: {
  valor: number;
  nombre: string;
  bloqueado: boolean;
  onCambiar: (cantidad: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 sm:justify-start">
      <button
        type="button"
        aria-label={`Una menos de ${nombre}`}
        disabled={bloqueado || valor <= 0}
        onClick={() => onCambiar(valor - 1)}
        className={botonCantidad}
      >
        <MinusIcon aria-hidden="true" className="h-5 w-5" />
      </button>
      <span className="w-6 text-center text-lg font-bold text-guirose-marino">
        {valor}
      </span>
      <button
        type="button"
        aria-label={`Una más de ${nombre}`}
        disabled={bloqueado || valor >= MAX_CANTIDAD}
        onClick={() => onCambiar(valor + 1)}
        className={botonCantidad}
      >
        <PlusIcon aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  );
}

type PropsExtension = {
  grupo: GrupoDeMedidas;
  cantidades: Record<string, number>;
  consultar: boolean;
  onCambiar: (valor: string, cantidad: number) => void;
  onAlternarConsulta: () => void;
  onQuitarTodo: () => void;
};

export function FilaExtension({
  grupo,
  cantidades,
  consultar,
  onCambiar,
  onAlternarConsulta,
  onQuitarTodo,
}: PropsExtension) {
  const datos = describirItem(grupo.opciones[0]);
  // de menor a mayor largo
  const opciones = [...grupo.opciones].sort(
    porTamano,
  );
  const total = opciones.reduce(
    (suma, o) => suma + (cantidades[claveDe(o)] ?? 0),
    0,
  );

  return (
    <article className="mt-5 grid gap-5 rounded-2xl border border-guirose-espuma-fuerte bg-white p-4 sm:p-5 lg:grid-cols-[350px_1fr] lg:items-center lg:gap-7 xl:grid-cols-1">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3.5">
          <div className="relative h-23 w-23 shrink-0">
            <FotoAccesorio
              foto={datos.foto}
              className="h-full w-full rounded-xl bg-guirose-espuma/60"
            />
            <span className={etiquetaPequena}>Opcional</span>
          </div>
          <div className="min-w-0">
            <h3
              id="titulo-extension"
              className="text-xl leading-tight font-bold text-guirose-marino"
            >
              {grupo.pregunta ?? grupo.titulo}
            </h3>
            <p className="mt-1 text-[15px] leading-snug text-guirose-texto">
              {AYUDA.extension(grupo)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {total > 0 && (
            <span
              aria-live="polite"
              className="rounded-full bg-guirose-espuma px-3 py-0.5 text-sm font-bold text-guirose-accion"
            >
              Total: {total} {total === 1 ? "extensión" : "extensiones"}
            </span>
          )}
          <button
            type="button"
            disabled={total === 0}
            onClick={onQuitarTodo}
            className={botonSecundario}
          >
            <TrashIcon aria-hidden="true" className="h-[18px] w-[18px]" />
            Quitar todo
          </button>
        </div>

        {/* "No estoy seguro" borra y bloquea las medidas */}
        <button
          type="button"
          aria-pressed={consultar}
          onClick={onAlternarConsulta}
          className={`flex w-full touch-manipulation select-none items-start gap-3 rounded-[14px] border-[1.5px] px-3.5 py-2.5 text-left transition duration-150 ease-out focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul ${
            consultar
              ? "border-guirose-accion bg-guirose-espuma"
              : "border-dashed border-[#B9CBDD] bg-white hover:border-guirose-accion"
          }`}
        >
          <span
            aria-hidden="true"
            className={`mt-0.5 flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-md border-2 ${
              consultar
                ? "border-guirose-accion bg-guirose-accion text-white"
                : "border-[#9FB3C8] bg-white"
            }`}
          >
            {consultar && <CheckIcon className="h-4 w-4" weight="bold" />}
          </span>
          <span>
            <span className="block text-base leading-snug font-semibold text-guirose-marino">
              No estoy seguro
            </span>
            <span className="block text-sm leading-snug text-guirose-texto">
              {consultar ? "Un asesor te ayudará a elegir." : "Que me asesoren"}
            </span>
          </span>
        </button>
      </div>

      <ul
        aria-labelledby="titulo-extension"
        className="grid grid-cols-2 gap-2.5 xl:grid-cols-3"
      >
        {opciones.map((o) => {
          const cantidad = cantidades[claveDe(o)] ?? 0;
          return (
            <li
              key={o.descripcion}
              className={`flex flex-col gap-1.5 rounded-[14px] border-[1.5px] py-2 pr-2 pl-3 sm:flex-row sm:items-center sm:justify-between sm:pl-4 ${
                consultar
                  ? "border-[#E3EAF2] bg-[#F5F7FA] opacity-45"
                  : cantidad > 0
                    ? "border-guirose-accion bg-guirose-espuma"
                    : "border-guirose-borde bg-white"
              }`}
            >
              <div className="flex items-baseline gap-2 sm:block">
                <span className="block text-lg leading-tight font-bold text-guirose-marino">
                  {etiquetaOpcion(o)}
                </span>
                {metrosOpcion(o) && (
                  <span className="block text-sm text-guirose-texto">
                    {metrosOpcion(o)}
                  </span>
                )}
              </div>
              <Cantidad
                valor={cantidad}
                bloqueado={consultar}
                nombre={`extensión de ${etiquetaOpcion(o)}`}
                onCambiar={(n) => onCambiar(claveDe(o), n)}
              />
            </li>
          );
        })}
      </ul>
    </article>
  );
}

// Una lista desplegable con su flecha
function Lista({
  id,
  etiqueta,
  valor,
  onCambiar,
  children,
}: {
  id: string;
  etiqueta?: string;
  valor: string;
  onCambiar: (valor: string) => void;
  children: ReactNode;
}) {
  return (
    <div>
      {etiqueta && (
        <label
          htmlFor={id}
          className="mb-1 block text-sm font-semibold text-guirose-texto"
        >
          {etiqueta}
        </label>
      )}
      <div className="relative">
        <select
          id={id}
          value={valor}
          onChange={(e) => onCambiar(e.target.value)}
          className={barra}
        >
          {children}
        </select>
        <CaretDownIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-4 h-5 w-5 -translate-y-1/2 text-guirose-marino"
        />
      </div>
    </div>
  );
}

// Tarjeta de una medida que el cliente elige en una lista (hélice, cable, llave, batería)
export function TarjetaMedida({
  grupo,
  valor,
  onCambiar,
  horizontal = false,
}: {
  grupo: GrupoDeMedidas;
  valor: string;
  onCambiar: (valor: string) => void;
  horizontal?: boolean;
}) {
  const idTitulo = `titulo-${grupo.grupo}`;
  const elegido = grupo.opciones.find((o) => claveDe(o) === valor);
  const datos = describirItem(elegido ?? grupo.opciones[0]);
  const marcas = porMarca(grupo.opciones);
  const dosListas = marcas.length > 1;
  const marcaElegida =
    valor === CONSULTAR
      ? CONSULTAR
      : (marcaCable(elegido ?? grupo.opciones[0]) ?? "");
  const largosDe = (marca: string) =>
    [...(marcas.find(([m]) => m === marca)?.[1] ?? [])].sort(porTamano);
  const ordenadas =
    grupo.grupo === "helice"
      ? grupo.opciones
      : [...grupo.opciones].sort(porTamano);

  // al cambiar de marca se queda el largo más parecido al que ya había
  function elegirMarca(marca: string) {
    if (marca === CONSULTAR) return onCambiar(CONSULTAR);
    const largos = largosDe(marca);
    if (!elegido) return onCambiar(claveDe(masGrande(largos)));
    const distancia = (o: ItemEquipamiento) =>
      Math.abs(tamanoOpcion(o) - tamanoOpcion(elegido));
    const cercano = largos.reduce((a, b) =>
      distancia(b) < distancia(a) ? b : a,
    );
    onCambiar(claveDe(cercano));
  }

  return (
    <article
      className={`${tarjeta} ${horizontal ? "sm:flex-row sm:items-center" : ""}`}
    >
      <div className={`relative ${horizontal ? envolturaLateral : ""}`}>
        <FotoAccesorio
          foto={datos.foto}
          className={horizontal ? fotoLateral : fotoGrande}
        />
      </div>

      <div className="flex flex-1 flex-col p-4.5">
        <h3
          id={idTitulo}
          className="text-xl font-bold leading-tight text-guirose-marino"
        >
          {grupo.titulo}
        </h3>
        <p className="mt-1.5 text-[15px] leading-snug text-guirose-texto">
          {AYUDA[grupo.grupo](grupo)}
        </p>

        <div className="mt-auto flex flex-col gap-2.5 pt-4">
          {dosListas ? (
            <>
              <Lista
                id={`${idTitulo}-marca`}
                etiqueta="Marca"
                valor={marcaElegida}
                onCambiar={elegirMarca}
              >
                {marcas.map(([marca]) => (
                  <option key={marca} value={marca}>
                    {marca}
                  </option>
                ))}
                <option value={CONSULTAR}>No estoy seguro</option>
              </Lista>
              {valor !== CONSULTAR && (
                <Lista
                  id={`${idTitulo}-largo`}
                  etiqueta="Largo"
                  valor={valor}
                  onCambiar={onCambiar}
                >
                  {largosDe(marcaElegida).map((o) => (
                    <option key={o.clave} value={claveDe(o)}>
                      {etiquetaCompleta(o)}
                    </option>
                  ))}
                </Lista>
              )}
            </>
          ) : (
            <Lista
              id={`${idTitulo}-lista`}
              etiqueta={ETIQUETA_LISTA[grupo.grupo]}
              valor={valor}
              onCambiar={onCambiar}
            >
              {ordenadas.map((o) => (
                <option key={o.clave} value={claveDe(o)}>
                  {textoOpcion(o)}
                </option>
              ))}
              <option value={CONSULTAR}>No estoy seguro</option>
            </Lista>
          )}
        </div>

        <p
          aria-live="polite"
          className="mt-2.5 min-h-5 text-sm leading-snug text-guirose-texto"
        >
          {valor === CONSULTAR
            ? "Un asesor te ayudará a elegir."
            : elegido && detalleCorto(grupo.grupo, elegido)}
        </p>
      </div>
    </article>
  );
}

// Tarjeta de un accesorio opcional con botón Agregar
export function TarjetaOpcional({
  item,
  agregado,
  onAlternar,
  horizontal = false,
}: {
  item: ItemEquipamiento;
  agregado: boolean;
  onAlternar: () => void;
  horizontal?: boolean;
}) {
  const datos = describirItem(item);
  const detalle = detalleBateria(item)?.split(" - ");

  return (
    <article className={`${tarjeta} ${horizontal ? "sm:flex-row sm:items-center" : ""}`}>
      <div className={horizontal ? envolturaLateral : ""}>
        <div className="relative w-full sm:w-auto">
          <FotoAccesorio
            foto={datos.foto}
            className={horizontal ? fotoLateral : fotoGrande}
          />
          <span className={etiquetaOpcional}>Opcional</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4.5">
        <h3 className="text-xl font-bold leading-tight text-guirose-marino">
          {datos.nombre} {detalle?.[0]}
        </h3>
        {detalle && detalle.length > 1 && (
          <p className="mt-1.5 text-[15px] leading-snug text-guirose-texto">
            {detalle.slice(1).join(" - ")}
          </p>
        )}

        <div className="mt-auto pt-4">
          <button
            type="button"
            aria-pressed={agregado}
            onClick={onAlternar}
            className={`flex h-13 w-full touch-manipulation select-none items-center justify-center gap-2 rounded-xl border-2 px-6 text-[17px] font-semibold transition duration-150 ease-out active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul ${
              agregado
                ? "border-guirose-marino bg-guirose-marino text-white"
                : "border-guirose-accion text-guirose-accion hover:bg-guirose-accion hover:text-white"
            }`}
          >
            {agregado ? (
              <CheckIcon aria-hidden="true" className="h-5 w-5" />
            ) : (
              <PlusIcon aria-hidden="true" className="h-5 w-5" />
            )}
            {agregado ? "Agregada" : "Agregar"}
          </button>
        </div>
        <p aria-hidden="true" className="mt-2.5 min-h-5" />
      </div>
    </article>
  );
}

// Texto de una opción de la tarjeta de elección
function textoEleccion(item: ItemEquipamiento, titulo: string) {
  const datos = describirItem(item);
  const partes = detalleBateria(item)?.split(" - ");
  if (!partes) return { principal: etiquetaCompleta(item), secundario: "" };
  const resto = datos.nombre.toLowerCase().startsWith(titulo.toLowerCase())
    ? datos.nombre.slice(titulo.length).trim()
    : datos.nombre;
  return {
    principal: [resto, partes[0]].filter(Boolean).join(" "),
    secundario: partes.slice(1).join(" - "),
  };
}

// Una sola tarjeta para un opcional con 2 o más opciones
// una lista con Sin batería / cada batería / No estoy seguro. Solo se puede elegir una
export function TarjetaEleccion({
  grupo,
  valor,
  onCambiar,
  horizontal = false,
}: {
  grupo: GrupoDeOpciones;
  valor: string;
  onCambiar: (valor: string) => void;
  horizontal?: boolean;
}) {
  const idTitulo = `titulo-eleccion-${grupo.grupo}`;
  const elegido = grupo.opciones.find((o) => claveDe(o) === valor);
  const datos = describirItem(elegido ?? grupo.opciones[0]);
  const detalle = elegido ? textoEleccion(elegido, grupo.titulo) : undefined;

  return (
    <article
      className={`${tarjeta} ${horizontal ? "sm:flex-row sm:items-center" : ""}`}
    >
      <div className={horizontal ? envolturaLateral : ""}>
        <div className="relative w-full sm:w-auto">
          <FotoAccesorio
            foto={datos.foto}
            className={horizontal ? fotoLateral : fotoGrande}
          />
          <span className={etiquetaOpcional}>Opcional</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4.5">
        <h3
          id={idTitulo}
          className="text-xl font-bold leading-tight text-guirose-marino"
        >
          {grupo.titulo}
        </h3>
        <p className="mt-1.5 text-[15px] leading-snug text-guirose-texto">
          Si la quieres, elige una opción.
        </p>

        <div className="mt-auto pt-4">
          <Lista
            id={`${idTitulo}-lista`}
            etiqueta="Opción"
            valor={valor}
            onCambiar={onCambiar}
          >
            <option value={SIN}>{`Sin ${grupo.titulo.toLowerCase()}`}</option>
            {grupo.opciones.map((o) => {
              const t = textoEleccion(o, grupo.titulo);
              return (
                <option key={o.clave} value={claveDe(o)}>
                  {[t.principal, t.secundario].filter(Boolean).join(" - ")}
                </option>
              );
            })}
            <option value={CONSULTAR}>No estoy seguro</option>
          </Lista>
        </div>

        <p
          aria-live="polite"
          className="mt-2.5 min-h-5 text-sm leading-snug text-guirose-texto"
        >
          {valor === CONSULTAR
            ? "Un asesor te ayudará a elegir."
            : detalle?.secundario}
        </p>
      </div>
    </article>
  );
}