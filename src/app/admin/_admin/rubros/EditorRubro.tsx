"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { PlusIcon } from "@phosphor-icons/react";
import { mensajeDe } from "@/panel/acceso";
import type { Aviso } from "@/panel/loteModelos";
import { tituloTipo, unir } from "@/panel/modelos";
import type { ResultadoGuardado } from "@/panel/potencias";
import {
  errorDeNombre,
  guardarRubro,
  type DetalleRubro,
  type ModeloDeRubro,
} from "@/panel/rubro";
import { cambiarRubroActivo } from "@/panel/rubros";
import DialogoConfirmar from "../DialogoConfirmar";
import { CampoTexto, Tarjeta } from "../editar/piezasEditor";
import { EtiquetaEstado } from "../modelos/piezas";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "../precios/clases";
import Interruptor from "./Interruptor";
import {
  CONFLICTO,
  DEMORA,
  notaDe,
  preguntaDe,
  resultadoDe,
} from "./preguntas";

type Props = {
  detalle: DetalleRubro;
  alEmpezar: () => void;
  // Solo muestra un mensaje: lo que falta guardar se queda en la pantalla
  alAviso: (aviso: Aviso) => void;
  // Vuelve a leer el rubro y muestra el mensaje
  alTerminar: (aviso: Aviso) => Promise<void>;
};

const TIPOS = ["2-tiempos", "4-tiempos"];

const porTipo = (modelos: ModeloDeRubro[]) =>
  TIPOS.map((tipo) => ({
    tipo,
    modelos: modelos.filter((m) => m.tipo === tipo),
  })).filter((g) => g.modelos.length > 0);

export default function EditorRubro({
  detalle,
  alEmpezar,
  alAviso,
  alTerminar,
}: Props) {
  const { rubro, unico, modelos } = detalle;
  const [nombre, setNombre] = useState(rubro.nombre);
  const [dentro, setDentro] = useState(detalle.dentro);
  const [error, setError] = useState<string | undefined>();
  const [ocupado, setOcupado] = useState(false);
  const [preguntando, setPreguntando] = useState(false);
  const [movimiento, setMovimiento] = useState(""); // para el lector de pantalla

  const suyos = modelos.filter((m) => dentro.includes(m.id));
  const otros = modelos.filter((m) => !dentro.includes(m.id));
  const enLaWeb = suyos.filter((m) => m.enLaWeb).length;
  const conFoto = suyos.filter((m) => m.conFoto).length;

  const otroNombre = nombre.trim() !== rubro.nombre;
  const quitados = otros.filter((m) => detalle.dentro.includes(m.id));
  const agregados = suyos.filter((m) => !detalle.dentro.includes(m.id));
  const sinGuardar = otroNombre || quitados.length > 0 || agregados.length > 0;

  // Los que se ven hoy y no quedarían en ningún otro rubro activo
  const sePierden = rubro.activo
    ? quitados.filter((m) => m.enLaWeb && m.tambienEn.length === 0)
    : [];
  const quedaVacio = rubro.activo && enLaWeb === 0;

  function mover(m: ModeloDeRubro, entra: boolean) {
    setDentro((antes) =>
      entra ? [...antes, m.id] : antes.filter((id) => id !== m.id),
    );
    setMovimiento(`${m.codigo} ${entra ? "agregado" : "quitado"}`);
  }

  // Guardar y encender siguen los mismos pasos: bloquear, intentar, avisar y soltar
  async function ejecutar(
    accion: () => Promise<ResultadoGuardado>,
    exito: string,
  ) {
    setOcupado(true);
    alEmpezar();
    try {
      const r = await accion();
      await alTerminar(
        r === "conflicto"
          ? { tipo: "aviso", lineas: [CONFLICTO] }
          : { tipo: "ok", lineas: [exito] },
      );
    } catch (e) {
      alAviso({ tipo: "aviso", lineas: [mensajeDe(e)] });
    } finally {
      setOcupado(false);
    }
  }

  function guardar(e: FormEvent) {
    e.preventDefault();
    const encontrado = errorDeNombre(nombre);
    setError(encontrado);
    if (encontrado || quedaVacio || !sinGuardar) return;
    ejecutar(
      () => guardarRubro(detalle, nombre, dentro),
      rubro.activo ? `Cambios guardados. ${DEMORA}` : "Cambios guardados.",
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl leading-tight font-bold">{rubro.nombre}</h1>
      <p role="status" className="sr-only">
        {movimiento}
      </p>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form
          onSubmit={guardar}
          noValidate
          className="flex min-w-0 flex-col gap-5"
        >
          <Tarjeta titulo="Nombre del rubro">
            <div className="flex max-w-[420px] flex-col gap-1.5">
              <CampoTexto
                id="nombre"
                aria-label="Nombre del rubro"
                valor={nombre}
                alCambiar={(v) => {
                  setNombre(v);
                  setError(undefined);
                }}
                error={error}
                maxLength={60}
                autoComplete="off"
              />
              {error ? (
                <p
                  id="nombre-error"
                  role="alert"
                  className="text-[13px] leading-snug font-semibold text-[#B42318]"
                >
                  {error}
                </p>
              ) : (
                <p
                  id="nombre-ayuda"
                  className={`text-[13px] leading-snug ${otroNombre ? "font-medium text-[#5C3B00]" : "text-[#4B5D70]"}`}
                >
                  {otroNombre
                    ? "Pon el mismo nombre en Kommo, en «Actividad económica asociada». Si no coincide, las cotizaciones llegarán sin la actividad."
                    : "Así lo ve el cliente en la web."}
                </p>
              )}
            </div>
          </Tarjeta>

          <Tarjeta
            titulo={`Modelos que ofrecemos (${suyos.length})`}
            ayuda={`Quien elija ${rubro.nombre.toLowerCase()} verá solo estos modelos.`}
          >
            {suyos.length === 0 && (
              <p className="text-[14px] text-[#4B5D70]">
                Todavía no tiene modelos. Agrégalos abajo.
              </p>
            )}
            {porTipo(suyos).map((g) => (
              <section key={g.tipo} aria-label={tituloTipo(g.tipo)}>
                <h3 className="border-b border-[#EDF3F9] pb-2 text-[15px] font-semibold text-[#3D4F63]">
                  {tituloTipo(g.tipo)}
                </h3>
                <ul className="divide-y divide-[#EDF3F9]">
                  {g.modelos.map((m) => (
                    <FilaModelo
                      key={m.id}
                      m={m}
                      ocupado={ocupado}
                      alQuitar={() => mover(m, false)}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </Tarjeta>

          {otros.length > 0 && (
            <Tarjeta titulo="Agregar otros modelos">
              {porTipo(otros).map((g) => (
                <section key={g.tipo} aria-label={tituloTipo(g.tipo)}>
                  <h3 className="text-[15px] font-semibold text-[#3D4F63]">
                    {tituloTipo(g.tipo)}
                  </h3>
                  <ul className="mt-2.5 flex flex-wrap gap-2.5">
                    {g.modelos.map((m) => (
                      <li key={m.id}>
                        <button
                          type="button"
                          disabled={ocupado}
                          onClick={() => mover(m, true)}
                          className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-full border border-[#B9D3EE] bg-white pr-4 pl-3 text-[14px] font-semibold transition duration-150 ease-out select-none hover:bg-guirose-espuma active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
                        >
                          <PlusIcon
                            aria-hidden="true"
                            weight="bold"
                            className="size-4 text-guirose-accion"
                          />
                          <span className="sr-only">Agregar </span>
                          {m.codigo}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </Tarjeta>
          )}

          {/* La barra se queda abajo de la pantalla mientras hay cambios sin guardar */}
          {sinGuardar && (
            <div className="sticky bottom-0 -mx-5 flex flex-col gap-2 border-t border-guirose-espuma-fuerte bg-[#F4F8FC]/95 px-5 py-3 backdrop-blur sm:flex-row sm:items-center md:-mx-10 md:px-10 lg:mx-0 lg:rounded-xl lg:border">
              <div className="flex-1 text-[14px] leading-snug text-[#5C3B00]">
                <p className="font-semibold">Tienes cambios sin guardar.</p>
                {quedaVacio ? (
                  <p>
                    Un rubro activo necesita al menos un modelo en la web. Deja
                    uno o apaga el rubro primero.
                  </p>
                ) : (
                  sePierden.length > 0 && (
                    <p>
                      {unir(
                        sePierden.map((m) => m.codigo),
                        "y",
                      )}{" "}
                      {sePierden.length === 1 ? "dejará" : "dejarán"} de verse
                      en la web.
                    </p>
                  )
                )}
              </div>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => {
                  setNombre(rubro.nombre);
                  setDentro(detalle.dentro);
                  setError(undefined);
                }}
                className={BOTON_SECUNDARIO}
              >
                Descartar
              </button>
              <button
                type="submit"
                disabled={ocupado || quedaVacio}
                className={BOTON_PRINCIPAL}
              >
                {ocupado ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          )}
        </form>

        <aside>
          <Tarjeta titulo="Se cotiza en la web">
            <div className="flex items-center gap-3">
              <Interruptor
                activo={rubro.activo}
                etiqueta={`Cotizar ${rubro.nombre} en la web`}
                disabled={
                  ocupado ||
                  sinGuardar ||
                  unico ||
                  (!rubro.activo && rubro.enLaWeb === 0)
                }
                alTocar={() => setPreguntando(true)}
              />
              <span className="text-[14px] leading-snug font-medium">
                {sinGuardar
                  ? "Guarda o descarta los cambios primero"
                  : notaDe(rubro, unico)}
              </span>
            </div>

            <div className="border-t border-[#EDF3F9] pt-4">
              <p className="text-[15px] font-semibold">
                {enLaWeb} de {suyos.length} modelos ya están en la web
              </p>
              <div
                aria-hidden="true"
                className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#E3ECF5]"
              >
                <div
                  className="h-full origin-left rounded-full bg-[#1A9A5B] transition-transform duration-200 ease-out motion-reduce:transition-none"
                  style={{
                    transform: `scaleX(${suyos.length ? enLaWeb / suyos.length : 0})`,
                  }}
                />
              </div>
              {enLaWeb < suyos.length && (
                <p className="mt-3 text-[13px] leading-snug text-[#4B5D70]">
                  Toca lo que falta en cada modelo para completarlo en su ficha.
                  {!rubro.activo &&
                    " Los que digan «Listo para mostrar» se muestran desde Modelos después de encender el rubro."}
                </p>
              )}
            </div>

            <div className="border-t border-[#EDF3F9] pt-4">
              <p className="text-[15px] leading-snug font-semibold">
                {conFoto} de {suyos.length} {conFoto === 1 ? "tiene" : "tienen"}{" "}
                su foto en la embarcación
              </p>
              <p className="mt-1.5 text-[13px] leading-snug text-[#4B5D70]">
                Se suben en{" "}
                <Link
                  href="/admin/potencias"
                  className="font-semibold text-guirose-accion underline"
                >
                  Potencias
                </Link>
                , en la pestaña de este rubro.
              </p>
            </div>
          </Tarjeta>
        </aside>
      </div>

      {preguntando && (
        <DialogoConfirmar
          {...preguntaDe(rubro)}
          texto={DEMORA}
          alCerrar={() => setPreguntando(false)}
          alConfirmar={() =>
            ejecutar(
              () => cambiarRubroActivo(rubro, !rubro.activo),
              resultadoDe(rubro),
            )
          }
        />
      )}
    </div>
  );
}

type PropsFila = { m: ModeloDeRubro; ocupado: boolean; alQuitar: () => void };

const ENLACE_FICHA =
  "inline-flex min-h-8 items-center rounded-full px-2.5 py-1 text-[13px] leading-tight font-semibold hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

function FilaModelo({ m, ocupado, alQuitar }: PropsFila) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div>
        <p className="flex flex-wrap items-baseline gap-x-3">
          <b className="text-[16px] font-semibold">{m.codigo}</b>
          <span className="text-[13px] text-[#4B5D70]">{m.detalle}</span>
        </p>
        {m.tambienEn.length > 0 && (
          <p className="text-[13px] font-semibold text-[#0B4A8F]">
            También en {unir(m.tambienEn, "y")}
          </p>
        )}
      </div>
      <div className="col-start-1 row-start-2 sm:col-start-2 sm:row-start-1">
        {m.enLaWeb ? (
          <EtiquetaEstado estado="web" />
        ) : m.faltas.length > 0 ? (
          <Link
            href={`/admin/modelo?id=${m.id}`}
            className={`${ENLACE_FICHA} bg-[#FFF1DA] text-[#5C3B00]`}
          >
            Falta {unir(m.faltas, "y")}
            <span className="sr-only"> en {m.codigo}</span>
          </Link>
        ) : (
          <span className={`${ENLACE_FICHA} bg-guirose-espuma text-[#0B4F8A]`}>
            Listo para mostrar
          </span>
        )}
      </div>
      <button
        type="button"
        disabled={ocupado}
        onClick={alQuitar}
        className="col-start-2 row-span-2 row-start-1 inline-flex min-h-11 touch-manipulation items-center px-2 text-[14px] font-semibold text-guirose-accion hover:underline disabled:cursor-not-allowed disabled:opacity-60 sm:col-start-3 sm:row-span-1 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
      >
        Quitar
        <span className="sr-only"> {m.codigo}</span>
      </button>
    </li>
  );
}
