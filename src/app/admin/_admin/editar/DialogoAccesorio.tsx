"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { mensajeDe } from "@/panel/acceso";
import {
  PiezaAusente,
  TIPOS,
  agregarPieza,
  avisoDeGrupo,
  buscarAccesorios,
  cambiarPieza,
  decidir,
  filaDeBorrador,
  grupoDeFamilia,
  opcionesDelGrupo,
  textoGrupo,
  textoSistema,
  textoTipo,
  validarPieza,
  type BorradorPieza,
  type Candidato,
  type ErroresPieza,
  type Pieza,
} from "@/panel/equipamiento";
import type { Aviso } from "@/panel/loteModelos";
import {
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
  CAMPO,
  VENTANA_ANCHA,
} from "../precios/clases";
import { Campo, CampoTexto } from "./piezasEditor";

// El accesorio sobre el que se trabaja (el que se buscó o el que se va a cambiar)
type Elegido = {
  id: number;
  nombre: string;
  detalle: string | null;
  erpId: string | null;
  familia: string;
  sistema: string;
};

type Props = {
  modo: { tipo: "agregar" } | { tipo: "cambiar"; pieza: Pieza };
  modelo: { id: number; codigo: string; enWeb: boolean };
  piezas: Pieza[]; // lo que lleva el modelo hoy
  alCerrar: () => void;
  alGuardar: (aviso: Aviso) => Promise<void>;
};

const deLaPieza = (p: Pieza): Elegido => ({
  id: p.accesorioId,
  nombre: p.nombre,
  detalle: p.detalle,
  erpId: p.erpId,
  familia: p.familia,
  sistema: p.sistema,
});

const deElCandidato = (c: Candidato): Elegido => ({
  id: c.id,
  nombre: c.nombre,
  detalle: c.detalle,
  erpId: c.erpId,
  familia: c.familia,
  sistema: c.sistema,
});

function borradorInicial(pieza: Pieza | null): BorradorPieza {
  if (!pieza) return { categoria: "", cantidad: "1", elige: null };
  return {
    categoria: pieza.categoria,
    cantidad: pieza.cantidad === null ? "" : String(pieza.cantidad),
    // En un opcional que ya existe, la casilla refleja lo que está guardado
    elige: pieza.categoria === "opcional" ? pieza.grupo !== null : null,
  };
}

// Agrega un accesorio a un modelo o cambia cómo va uno que ya está
export default function DialogoAccesorio({
  modo,
  modelo,
  piezas,
  alCerrar,
  alGuardar,
}: Props) {
  const ventana = useRef<HTMLDialogElement>(null);
  const id = useId();
  const editando = modo.tipo === "cambiar" ? modo.pieza : null;

  const [texto, setTexto] = useState("");
  const [hallazgo, setHallazgo] = useState<{
    texto: string;
    lista: Candidato[];
    error: string | null;
  } | null>(null);
  const [elegido, setElegido] = useState<Elegido | null>(
    editando ? deLaPieza(editando) : null,
  );
  const [borrador, setBorrador] = useState<BorradorPieza>(() =>
    borradorInicial(editando),
  );
  const [errores, setErrores] = useState<ErroresPieza>({});
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    const dialogo = ventana.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  // ---------- Búsqueda (solo al agregar) ----------

  const idsEnElModelo = useMemo(
    () => new Set(piezas.map((p) => p.accesorioId)),
    [piezas],
  );
  const agregando = modo.tipo === "agregar";

  useEffect(() => {
    if (!agregando) return;
    const q = texto.trim();
    if (q.length < 2) return;
    let vigente = true;
    // Se espera un momento después de la última tecla para no buscar por cada letra
    const espera = setTimeout(() => {
      buscarAccesorios(q, idsEnElModelo)
        .then(
          (lista) => vigente && setHallazgo({ texto: q, lista, error: null }),
        )
        .catch(
          (e) =>
            vigente &&
            setHallazgo({ texto: q, lista: [], error: mensajeDe(e) }),
        );
    }, 300);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [texto, agregando, idsEnElModelo]);

  const consulta = texto.trim();
  const buscando = consulta.length >= 2 && hallazgo?.texto !== consulta;
  const resultados = consulta.length >= 2 ? (hallazgo?.lista ?? []) : [];
  const errorBusqueda =
    consulta.length >= 2 && hallazgo?.texto === consulta
      ? hallazgo.error
      : null;

  // ---------- Lo que se deduce del accesorio elegido ----------

  const grupoPosible = elegido ? grupoDeFamilia(elegido.familia) : null;
  const otras =
    elegido && grupoPosible
      ? opcionesDelGrupo(piezas, grupoPosible, elegido.id)
      : [];
  const decision = decidir(borrador, grupoPosible, otras.length > 0);
  const avisoGrupo = avisoDeGrupo(otras, borrador.categoria, decision.grupo);
  const siguienteOrden = piezas.reduce((m, p) => Math.max(m, p.orden), -1) + 1;

  function elegir(c: Candidato) {
    setElegido(deElCandidato(c));
    setBorrador((b) => ({ ...b, elige: null }));
    setErrores({});
    setError(null);
  }

  function cambiar<K extends keyof BorradorPieza>(
    campo: K,
    valor: BorradorPieza[K],
  ) {
    setBorrador((antes) => ({ ...antes, [campo]: valor }));
    setErrores((antes) => ({ ...antes, [campo as string]: undefined }));
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!elegido) return;
    const encontrados = validarPieza(borrador, decision);
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    const fila = filaDeBorrador(borrador, decision);
    setOcupado(true);
    setError(null);
    try {
      if (editando) await cambiarPieza(modelo.id, elegido.id, fila);
      else await agregarPieza(modelo.id, elegido.id, siguienteOrden, fila);
    } catch (falla) {
      if (falla instanceof PiezaAusente) {
        // Otra persona lo quitó: se cierra y se vuelve a leer la lista
        ventana.current?.close();
        await alGuardar({ tipo: "aviso", lineas: [falla.message] });
        return;
      }
      setError(mensajeDe(falla));
      setOcupado(false);
      return;
    }

    const como = decision.elige
      ? "Opcional, con opciones a elegir"
      : textoTipo(fila.categoria);
    const web = modelo.enWeb ? " Sale en la web en 5 a 15 minutos." : "";
    ventana.current?.close();
    await alGuardar({
      tipo: "ok",
      lineas: [
        editando
          ? `Cambiaste ${elegido.nombre} en ${modelo.codigo}: ahora va como «${como}».${web}`
          : `Agregaste ${elegido.nombre} a ${modelo.codigo} como «${como}».${web}`,
      ],
    });
  }

  return (
    <dialog
      ref={ventana}
      aria-labelledby={`${id}-titulo`}
      onClose={alCerrar}
      className={VENTANA_ANCHA}
    >
      <form
        onSubmit={enviar}
        noValidate
        className="flex flex-col gap-5 p-5 sm:p-6"
      >
        <div className="flex flex-col gap-1">
          <h2
            id={`${id}-titulo`}
            className="text-[22px] leading-tight font-bold text-guirose-marino"
          >
            {editando
              ? `Cambiar ${editando.nombre} en ${modelo.codigo}`
              : `Agregar accesorio a ${modelo.codigo}`}
          </h2>
          <p className="text-[14px] leading-snug text-[#3D4F63]">
            {editando
              ? `El cambio vale solo para ${modelo.codigo}. En los demás modelos el accesorio queda como está.`
              : "Busca en el catálogo de accesorios. Si no está, créalo primero en Accesorios."}
          </p>
        </div>

        {/* 1. Qué accesorio */}
        {editando ? (
          <div className="flex flex-col gap-0.5 rounded-xl border border-guirose-espuma-fuerte bg-[#F4F8FC] px-4 py-3">
            <span className="text-[15px] font-semibold">{editando.nombre}</span>
            {editando.detalle && (
              <span className="text-[13px] text-[#4B5D70]">
                {editando.detalle}
              </span>
            )}
            <span className="text-[13px] text-[#4B5D70]">
              {editando.erpId
                ? `Código ERP: ${editando.erpId}`
                : "Sin código ERP"}
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={`${id}-buscar`}
                className="text-[14px] font-semibold"
              >
                Buscar por nombre o código ERP
              </label>
              <input
                id={`${id}-buscar`}
                type="search"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                className={CAMPO}
              />
            </div>

            <p
              role="status"
              className="min-h-5 text-[13px] leading-snug text-[#4B5D70]"
            >
              {consulta.length < 2
                ? "Escribe al menos 2 letras."
                : buscando
                  ? "Buscando…"
                  : errorBusqueda
                    ? ""
                    : resultados.length === 0
                      ? "No se encontró ningún accesorio activo con ese texto."
                      : resultados.length === 1
                        ? "1 resultado."
                        : `${resultados.length} resultados.`}
            </p>
            {errorBusqueda && (
              <p
                role="alert"
                className="text-[14px] font-semibold text-[#B42318]"
              >
                {errorBusqueda}
              </p>
            )}

            {resultados.length > 0 && (
              <fieldset className="flex flex-col gap-2">
                <legend className="sr-only">Resultados</legend>
                {resultados.map((c) => (
                  <label
                    key={c.id}
                    className={`flex items-start gap-3 rounded-xl border-[1.5px] px-4 py-3 has-[:checked]:border-guirose-accion has-[:checked]:bg-guirose-espuma has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-guirose-azul ${
                      c.yaEsta
                        ? "cursor-not-allowed border-guirose-espuma-fuerte bg-[#F7F9FB] text-[#6B7A89]"
                        : "cursor-pointer border-guirose-espuma-fuerte bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${id}-accesorio`}
                      checked={elegido?.id === c.id}
                      disabled={c.yaEsta}
                      onChange={() => elegir(c)}
                      className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-guirose-accion"
                    />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-[15px] font-semibold">
                        {c.nombre}
                        {c.detalle ? ` - ${c.detalle}` : ""}
                      </span>
                      <span className="text-[13px] text-[#4B5D70]">
                        {c.erpId ? `Código ERP: ${c.erpId}` : "Sin código ERP"}{" "}
                        - en {c.enModelos}{" "}
                        {c.enModelos === 1 ? "modelo" : "modelos"}
                      </span>
                      {c.yaEsta && (
                        <span className="text-[13px] font-semibold text-[#7A4F00]">
                          Ya está en este modelo
                        </span>
                      )}
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
          </div>
        )}

        {/* 2. Cómo va en este modelo */}
        {elegido ? (
          <>
            {!editando && (
              <p className="text-[14px] text-[#3D4F63]">
                Elegido: <strong>{elegido.nombre}</strong>
              </p>
            )}

            <fieldset className="flex flex-col gap-2.5">
              <legend className="mb-2 text-[15px] font-semibold">
                Cómo va en este modelo
              </legend>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {TIPOS.map((t) => {
                  const sinGrupo =
                    t.clave === "medida" && grupoPosible === null;
                  return (
                    <label
                      key={t.clave}
                      className={`flex items-start gap-2.5 rounded-xl border-[1.5px] border-guirose-espuma-fuerte px-3.5 py-3 has-[:checked]:border-guirose-accion has-[:checked]:bg-guirose-espuma has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-guirose-azul ${
                        sinGrupo
                          ? "cursor-not-allowed bg-[#F7F9FB] text-[#6B7A89]"
                          : "cursor-pointer bg-white"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`${id}-tipo`}
                        value={t.clave}
                        checked={borrador.categoria === t.clave}
                        disabled={sinGrupo}
                        onChange={() => cambiar("categoria", t.clave)}
                        className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-guirose-accion"
                      />
                      <span className="flex flex-col gap-0.5">
                        <span className="text-[14px] font-semibold">
                          {t.texto}
                          {editando?.categoria === t.clave && (
                            <span className="ml-2 rounded-full bg-[#FFF4DB] px-2 py-0.5 text-[12px] font-semibold text-[#7A4F00]">
                              Hoy
                            </span>
                          )}
                        </span>
                        <span className="text-[13px] leading-snug text-[#4B5D70]">
                          {sinGrupo
                            ? "Este accesorio no pertenece a un grupo de medidas."
                            : t.ayuda}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {errores.categoria && (
                <p
                  role="alert"
                  className="text-[13px] leading-snug font-semibold text-[#B42318]"
                >
                  {errores.categoria}
                </p>
              )}
            </fieldset>

            {/* 3. Opciones a elegir (solo en Opcional) */}
            {borrador.categoria === "opcional" && (
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`${id}-elige`}
                  className={`flex min-h-11 items-center gap-3 text-[15px] font-semibold ${
                    grupoPosible === null
                      ? "cursor-not-allowed opacity-60"
                      : "cursor-pointer"
                  }`}
                >
                  <input
                    id={`${id}-elige`}
                    type="checkbox"
                    checked={decision.elige}
                    disabled={grupoPosible === null}
                    aria-describedby={`${id}-elige-ayuda`}
                    onChange={(e) => cambiar("elige", e.target.checked)}
                    className="h-5 w-5 shrink-0 accent-guirose-accion focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
                  />
                  El cliente elige una opción de un grupo
                </label>
                <p
                  id={`${id}-elige-ayuda`}
                  className="text-[13px] leading-snug text-[#4B5D70]"
                >
                  {grupoPosible === null
                    ? "Este accesorio no tiene opciones para elegir."
                    : otras.length === 0
                      ? `Todavía no hay otra opción del grupo ${textoGrupo(grupoPosible)} en este modelo; agrega la otra para que el cliente pueda elegir.`
                      : `Este modelo ya tiene otra opción del grupo ${textoGrupo(grupoPosible)}: ${otras
                          .map(
                            (o) =>
                              o.nombre + (o.detalle ? ` (${o.detalle})` : ""),
                          )
                          .join(", ")}.`}
                </p>
              </div>
            )}

            {decision.grupo && (
              <p className="text-[14px] text-[#3D4F63]">
                Grupo: <strong>{textoGrupo(decision.grupo)}</strong>
              </p>
            )}

            {avisoGrupo && (
              <p
                role="note"
                className="rounded-lg bg-[#FFF4DB] px-3 py-2.5 text-[14px] leading-snug text-[#5C3B00]"
              >
                {avisoGrupo}
              </p>
            )}

            <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
              <div className="w-40">
                <Campo
                  id={`${id}-cantidad`}
                  etiqueta="Cantidad"
                  ayuda={
                    borrador.categoria === "medida"
                      ? "Vacía = la elige el cliente."
                      : undefined
                  }
                  error={errores.cantidad}
                >
                  <CampoTexto
                    id={`${id}-cantidad`}
                    valor={borrador.cantidad}
                    alCambiar={(v) => cambiar("cantidad", v)}
                    error={errores.cantidad}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={2}
                  />
                </Campo>
              </div>
              <div className="flex min-h-12 flex-col gap-0.5 sm:pt-0.5">
                <span className="text-[14px] font-semibold">
                  Se mostrará en
                </span>
                <span className="text-[14px] text-[#3D4F63]">
                  {textoSistema(elegido.sistema)} (lo dice su familia)
                </span>
              </div>
            </div>
          </>
        ) : (
          <p className="text-[14px] text-[#4B5D70]">
            Elige un accesorio de la lista para continuar.
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-[#FDECEA] px-3 py-2.5 text-[14px] leading-snug font-semibold text-[#B3261E]"
          >
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-[#EDF3F9] pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => ventana.current?.close()}
            disabled={ocupado}
            className={BOTON_SECUNDARIO}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={ocupado || !elegido}
            className={BOTON_PRINCIPAL}
          >
            {ocupado
              ? "Guardando…"
              : editando
                ? "Guardar cambio"
                : "Agregar al modelo"}
          </button>
        </div>
      </form>
    </dialog>
  );
}