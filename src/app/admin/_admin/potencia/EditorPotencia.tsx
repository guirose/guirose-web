"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { RUBRO_PESCA } from "@/contenido/fotosLancha.mjs";
import { mensajeDe } from "@/panel/acceso";
import { quitarFoto, subirFoto, type LugarFoto } from "@/panel/fotosPotencia";
import type { Aviso } from "@/panel/loteModelos";
import { tituloTipo } from "@/panel/modelos";
import {
  cambiarActivo,
  CAMPOS_FICHA,
  crearPotencia,
  datosDe,
  enLaWeb,
  guardarPotencia,
  mismosDatos,
  POTENCIA_VACIA,
  validar,
  type DatosPotencia,
  type ErroresPotencia,
  type FilaPotencia,
  type LineaPotencia,
  type Mando,
  type ResultadoGuardado,
  type TipoPotencia,
} from "@/panel/potencias";
import { EtiquetaActivo } from "../accesorios/FilaAccesorios";
import DialogoConfirmar from "../DialogoConfirmar";
import { Campo, CampoTexto, Tarjeta } from "../editar/piezasEditor";
import { EtiquetaEstado } from "../modelos/piezas";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, CAMPO } from "../precios/clases";
import FotosPotencia, { NOMBRE_MANDO, type Pestanas } from "./FotosPotencia";

type Props = {
  fila: FilaPotencia | null; // null = potencia nueva
  pestanas: Pestanas; // el rubro que se está viendo en cada mando
  alCambiarPestana: (mando: Mando, rubro: number) => void;
  alEmpezar: () => void;
  // Solo muestra un mensaje lo escrito en el formulario se queda
  alAviso: (aviso: Aviso) => void;
  // Vuelve a leer la potencia y muestra el mensaje
  alTerminar: (aviso: Aviso) => Promise<void>;
  // Una potencia nueva ya se creó: la pantalla pasa a editarla
  alCrear: (id: number) => void;
};

const CONFLICTO =
  "Otra persona cambió esta potencia antes que tú, así que no se guardó nada. Ya se cargó la versión nueva: revisa y vuelve a intentar.";

const LINEAS: LineaPotencia[] = ["SeaPro", "FourStroke", "TwoStroke"];
const TIPOS: TipoPotencia[] = ["2-tiempos", "4-tiempos"];
const SELECTOR = `${CAMPO} disabled:cursor-not-allowed disabled:bg-[#F4F6F8]`;

// Un rubro apagado todavía no se ve en la web
const apagado = (lugar: LugarFoto) =>
  lugar.cual === "lancha" && !lugar.rubro.activo;

function textoQuitar(lugar: LugarFoto): { titulo: string; texto: string } {
  const mando = NOMBRE_MANDO[lugar.mando].toLowerCase();
  if (lugar.cual === "motor")
    return {
      titulo: `¿Quitar la foto 1 de ${mando}?`,
      texto:
        "Los modelos con este mando volverán a usar la imagen que viene con el sitio, si existe.",
    };
  const { slug, nombre } = lugar.rubro;
  return {
    titulo: `¿Quitar la foto 2 de ${mando} en ${nombre.toLowerCase()}?`,
    texto:
      slug === RUBRO_PESCA
        ? "La ficha mostrará solo la foto 1 y la pantalla de elegir mando usará la foto general."
        : "En ese rubro, la web mostrará solo el motor hasta que subas otra.",
  };
}
type Pregunta = { clase: "archivar" } | { clase: "quitar"; lugar: LugarFoto };

export default function EditorPotencia({
  fila,
  pestanas,
  alCambiarPestana,
  alEmpezar,
  alAviso,
  alTerminar,
  alCrear,
}: Props) {
  const inicial = useMemo(
    () => (fila ? datosDe(fila) : POTENCIA_VACIA),
    [fila],
  );
  const [datos, setDatos] = useState<DatosPotencia>(inicial);
  const [errores, setErrores] = useState<ErroresPotencia>({});
  const [ocupado, setOcupado] = useState(false);
  const [subiendo, setSubiendo] = useState<LugarFoto | null>(null);
  const [pregunta, setPregunta] = useState<Pregunta | null>(null);

  const sinGuardar = fila === null || !mismosDatos(inicial, datos);
  // El tipo y los HP forman el código de los modelos: con modelos ya no se cambian
  const fija = fila !== null && fila.modelos.length > 0;
  const ofrecidos = fila ? enLaWeb(fila) : 0;

  function cambiar<K extends keyof DatosPotencia>(
    campo: K,
    valor: DatosPotencia[K],
  ) {
    setDatos((antes) => ({ ...antes, [campo]: valor }));
    setErrores((antes) => ({ ...antes, [campo]: undefined }));
  }

  // Todas las acciones siguen los mismos pasos: bloquear, intentar, avisar y soltar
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
    } catch (error) {
      alAviso({ tipo: "aviso", lineas: [mensajeDe(error)] });
    } finally {
      setOcupado(false);
      setSubiendo(null);
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const encontrados = validar(datos);
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) {
      alAviso({
        tipo: "aviso",
        lineas: ["Falta corregir los campos marcados en rojo."],
      });
      return;
    }
    if (fila) {
      await ejecutar(
        () => guardarPotencia(fila, datos),
        "Cambios guardados. Ya se ven en la web.",
      );
      return;
    }
    setOcupado(true);
    alEmpezar();
    try {
      alCrear(await crearPotencia(datos));
    } catch (error) {
      alAviso({ tipo: "aviso", lineas: [mensajeDe(error)] });
    } finally {
      setOcupado(false);
    }
  }

  function subir(lugar: LugarFoto, archivo: File) {
    if (!fila) return;
    setSubiendo(lugar);
    ejecutar(
      () => subirFoto(fila, lugar, archivo),
      apagado(lugar)
        ? "Foto guardada. Se verá en la web cuando enciendas su rubro."
        : "Foto guardada. Ya se ve en la web.",
    );
  }

  function confirmar() {
    if (!fila || !pregunta) return;
    if (pregunta.clase === "archivar")
      ejecutar(() => cambiarActivo(fila, false), "Potencia archivada.");
    else
      ejecutar(
        () => quitarFoto(fila, pregunta.lugar),
        apagado(pregunta.lugar)
          ? "Foto quitada."
          : "Foto quitada. Ya no sale en la web.",
      );
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-3xl leading-tight font-bold">
          {fila ? `${fila.hp} HP - ${tituloTipo(fila.tipo)}` : "Nueva potencia"}
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-[14px] text-[#4B5D70]">
          {fila ? (
            <>
              <EtiquetaActivo activo={fila.activo} />
              <span>
                Mercury {fila.linea} - {fila.modelos.length} modelos,{" "}
                {ofrecidos} en la web
              </span>
            </>
          ) : (
            <span>
              Nace sin modelos ni fotos. No sale en la web hasta que ofrezcas
              uno de sus modelos.
            </span>
          )}
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form
          onSubmit={guardar}
          noValidate
          className="flex min-w-0 flex-col gap-5"
        >
          <Tarjeta
            titulo="Identidad"
            ayuda={
              fija
                ? "El tipo y la potencia ya no se cambian porque tiene modelos."
                : "El tipo y la potencia forman el código de sus modelos. Revísalos bien."
            }
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <Campo id="tipo" etiqueta="Tipo">
                <select
                  id="tipo"
                  value={datos.tipo}
                  disabled={fija}
                  onChange={(e) =>
                    cambiar("tipo", e.target.value as TipoPotencia)
                  }
                  className={SELECTOR}
                >
                  {TIPOS.map((t) => (
                    <option key={t} value={t}>
                      {tituloTipo(t)}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo id="hp" etiqueta="Potencia (HP)" error={errores.hp}>
                <CampoTexto
                  id="hp"
                  valor={datos.hp}
                  alCambiar={(v) => cambiar("hp", v)}
                  error={errores.hp}
                  disabled={fija}
                  inputMode="numeric"
                  maxLength={3}
                  autoComplete="off"
                  className={SELECTOR}
                />
              </Campo>
              <Campo id="linea" etiqueta="Línea">
                <select
                  id="linea"
                  value={datos.linea}
                  onChange={(e) =>
                    cambiar("linea", e.target.value as LineaPotencia)
                  }
                  className={SELECTOR}
                >
                  {LINEAS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </Campo>
            </div>
          </Tarjeta>

          {fila && (
            <FotosPotencia
              fila={fila}
              subiendo={subiendo}
              bloqueado={ocupado}
              sinGuardar={sinGuardar}
              pestanas={pestanas}
              alCambiarPestana={alCambiarPestana}
              alSubir={subir}
              alQuitar={(lugar) => setPregunta({ clase: "quitar", lugar })}
            />
          )}

          <Tarjeta titulo="Texto de la ficha">
            <Campo
              id="descripcion"
              etiqueta="Descripción"
              ayuda={`De 20 a 1000 letras (${datos.descripcion.trim().length}). Se muestra en la ficha de todos sus modelos.`}
              error={errores.descripcion}
            >
              <textarea
                id="descripcion"
                value={datos.descripcion}
                onChange={(e) => cambiar("descripcion", e.target.value)}
                maxLength={1000}
                aria-invalid={errores.descripcion ? true : undefined}
                aria-describedby={
                  errores.descripcion
                    ? "descripcion-error"
                    : "descripcion-ayuda"
                }
                className={`${CAMPO} h-auto min-h-32 resize-y py-3 leading-snug`}
              />
            </Campo>
          </Tarjeta>

          <Tarjeta
            titulo="Ficha técnica"
            ayuda="Peso, cola, mando y elevación van en cada modelo, no aquí."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              {CAMPOS_FICHA.map((c) => (
                <Campo
                  key={c.clave}
                  id={c.clave}
                  etiqueta={
                    c.opcional ? `${c.etiqueta} (opcional)` : c.etiqueta
                  }
                  ayuda={`Por ejemplo: ${c.ejemplo}`}
                  error={errores[c.clave]}
                >
                  <CampoTexto
                    id={c.clave}
                    valor={datos[c.clave]}
                    alCambiar={(v) => cambiar(c.clave, v)}
                    error={errores[c.clave]}
                    maxLength={c.maximo}
                    autoComplete="off"
                  />
                </Campo>
              ))}
            </div>
          </Tarjeta>

          {/* La barra se queda abajo de la pantalla mientras hay cambios sin guardar */}
          {sinGuardar && (
            <div className="sticky bottom-0 -mx-5 flex flex-col gap-2 border-t border-guirose-espuma-fuerte bg-[#F4F8FC]/95 px-5 py-3 backdrop-blur sm:flex-row sm:items-center md:-mx-10 md:px-10 lg:mx-0 lg:rounded-xl lg:border">
              <p className="flex-1 text-[14px] font-semibold text-[#5C3B00]">
                {fila
                  ? "Tienes cambios sin guardar."
                  : "Esta potencia todavía no se creó."}
              </p>
              {fila ? (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => {
                    setDatos(inicial);
                    setErrores({});
                  }}
                  className={BOTON_SECUNDARIO}
                >
                  Descartar
                </button>
              ) : (
                <Link href="/admin/potencias" className={BOTON_SECUNDARIO}>
                  Cancelar
                </Link>
              )}
              <button
                type="submit"
                disabled={ocupado}
                className={BOTON_PRINCIPAL}
              >
                {ocupado
                  ? "Guardando..."
                  : fila
                    ? "Guardar cambios"
                    : "Crear potencia"}
              </button>
            </div>
          )}
        </form>

        {fila && (
          <aside className="flex flex-col gap-5">
            <Tarjeta titulo={`Modelos de ${fila.hp} HP`}>
              {fila.modelos.length === 0 ? (
                <p className="text-[14px] text-[#4B5D70]">
                  Todavía no tiene modelos.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-guirose-espuma-fuerte">
                  {fila.modelos.map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center justify-between gap-3 py-1"
                    >
                      <Link
                        href={`/admin/modelo?id=${m.id}`}
                        className="inline-flex min-h-11 items-center text-[14px] font-semibold text-guirose-accion hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
                      >
                        {m.codigo}
                      </Link>
                      <EtiquetaEstado estado={m.estado} />
                    </li>
                  ))}
                </ul>
              )}
            </Tarjeta>

            <Tarjeta
              titulo={
                fila.activo ? "Retirar la potencia" : "Potencia archivada"
              }
              ayuda={
                !fila.activo
                  ? "No sale en la web. Al restaurarla, sus modelos siguen sin ofrecerse hasta que los muestres."
                  : ofrecidos > 0
                    ? `Primero quita de la web ${ofrecidos === 1 ? "el modelo que se ofrece" : `sus ${ofrecidos} modelos ofrecidos`}.`
                    : "Archivar no borra nada y se puede restaurar."
              }
            >
              <button
                type="button"
                disabled={
                  ocupado || sinGuardar || (fila.activo && ofrecidos > 0)
                }
                onClick={() =>
                  fila.activo
                    ? setPregunta({ clase: "archivar" })
                    : ejecutar(
                        () => cambiarActivo(fila, true),
                        "Potencia restaurada.",
                      )
                }
                className={`${BOTON_SECUNDARIO} self-start`}
              >
                {fila.activo ? "Archivar potencia" : "Restaurar potencia"}
              </button>
              {sinGuardar && (
                <p className="text-[13px] leading-snug text-[#4B5D70]">
                  Guarda o descarta los cambios primero.
                </p>
              )}
            </Tarjeta>
          </aside>
        )}
      </div>

      {fila && pregunta && (
        <DialogoConfirmar
          titulo={
            pregunta.clase === "archivar"
              ? `¿Archivar ${fila.hp} HP de ${tituloTipo(fila.tipo)}?`
              : textoQuitar(pregunta.lugar).titulo
          }
          texto={
            pregunta.clase === "archivar"
              ? "Deja de salir en el catálogo. No se borra nada y se puede restaurar cuando quieras."
              : textoQuitar(pregunta.lugar).texto
          }
          boton={pregunta.clase === "archivar" ? "Archivar" : "Quitar foto"}
          alCerrar={() => setPregunta(null)}
          alConfirmar={confirmar}
        />
      )}
    </div>
  );
}