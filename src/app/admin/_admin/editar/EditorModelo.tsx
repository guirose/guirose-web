"use client";

import { useMemo, useState, type FormEvent } from "react";
import { mensajeDe } from "@/panel/acceso";
import {
  marcarSinEquipamiento,
  quitarPieza,
  type Pieza,
} from "@/panel/equipamiento";
import type { CualFoto } from "@/panel/fotosPotencia";
import {
  OPCIONES_DISPONIBILIDAD,
  permitidas,
  type Accion,
  type Aviso,
} from "@/panel/loteModelos";
import {
  cambiarEstado,
  guardarModelo,
  listaParaLaWeb,
  mismosDatos,
  normalizarErp,
  quitarFotoModelo,
  subirFotoModelo,
  usosCambiados,
  validar,
  type DatosModelo,
  type DetalleModelo,
  type Errores,
  type NivelUso,
  type ResultadoGuardado,
} from "@/panel/modelo";
import { fechaCorta } from "@/panel/modelos";
import DialogoConfirmar from "../DialogoConfirmar";
import { EtiquetaEstado } from "../modelos/piezas";
import FotosPotencia from "../potencia/FotosPotencia";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, CAMPO } from "../precios/clases";
import DialogoAccesorio from "./DialogoAccesorio";
import DialogoArchivar from "./DialogoArchivar";
import DialogoQuitar from "./DialogoQuitar";
import EquipamientoModelo from "./EquipamientoModelo";
import {
  Campo,
  CampoTexto,
  CasillaTexto,
  ListaParaLaWeb,
  Opciones,
  Tarjeta,
} from "./piezasEditor";

const NIVELES: { clave: NivelUso; texto: string }[] = [
  { clave: "recomendado", texto: "Recomendado" },
  { clave: "posible", texto: "Posible" },
  { clave: "ninguno", texto: "No aplica" },
];

type VentanaEquipo =
  | { tipo: "agregar" }
  | { tipo: "cambiar"; pieza: Pieza }
  | { tipo: "quitar"; pieza: Pieza };

type Props = {
  detalle: DetalleModelo;
  alEmpezar: () => void;
  alTerminar: (aviso: Aviso) => Promise<void>; // vuelve a leer el modelo y muestra el aviso
};

const CONFLICTO =
  "Otra persona cambió este modelo antes que tú, así que no se guardó nada. Ya se cargó la versión nueva: revisa y vuelve a intentar.";

export default function EditorModelo({
  detalle,
  alEmpezar,
  alTerminar,
}: Props) {
  const { fila } = detalle;
  const [datos, setDatos] = useState<DatosModelo>(detalle.datos);
  const [usos, setUsos] = useState(detalle.usos);
  const [errores, setErrores] = useState<Errores>({});
  const [ocupado, setOcupado] = useState(false);
  const [archivando, setArchivando] = useState(false);
  const [subiendo, setSubiendo] = useState<CualFoto | null>(null);
  const [quitando, setQuitando] = useState<CualFoto | null>(null);
  const [ventanaEquipo, setVentanaEquipo] = useState<VentanaEquipo | null>(
    null,
  );

  const sinGuardar = useMemo(
    () =>
      !mismosDatos(detalle.datos, datos) ||
      usosCambiados(detalle.usos, usos).length > 0,
    [detalle, datos, usos],
  );
  const pasos = useMemo(() => listaParaLaWeb(detalle), [detalle]);
  const permiso = permitidas([fila]);
  const archivado = fila.estado === "archivado";

  // En el nombre de los usos se avisa si el rubro está apagado en la web
  const sinUsoRecomendado =
    fila.estado === "web" &&
    !usos.some((u) => u.nivel === "recomendado" && u.activo);

  function cambiar<K extends keyof DatosModelo>(
    campo: K,
    valor: DatosModelo[K],
  ) {
    setDatos((antes) => ({ ...antes, [campo]: valor }));
    setErrores((antes) => ({ ...antes, [campo as string]: undefined }));
  }

  function elegirNivel(id: number, nivel: NivelUso) {
    setUsos((antes) => antes.map((u) => (u.id === id ? { ...u, nivel } : u)));
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const encontrados = validar(datos, fila.estado);
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    setOcupado(true);
    alEmpezar();
    try {
      const r = await guardarModelo(detalle, datos, usos);
      if (r === "conflicto") {
        await alTerminar({ tipo: "aviso", lineas: [CONFLICTO] });
        return;
      }
      await alTerminar({
        tipo: "ok",
        lineas: [
          fila.estado === "web"
            ? "Cambios guardados. Salen en la web en 5 a 15 minutos."
            : "Cambios guardados.",
        ],
      });
    } catch (error) {
      // Si falló a medias, igual se vuelve a leer para mostrar lo que sí quedó guardado
      await alTerminar({ tipo: "aviso", lineas: [mensajeDe(error)] });
    } finally {
      setOcupado(false);
    }
  }

  async function aplicar(accion: Accion, textoOk: string) {
    setOcupado(true);
    alEmpezar();
    try {
      const r = await cambiarEstado(detalle, accion);
      if (r.tipo === "conflicto")
        await alTerminar({ tipo: "aviso", lineas: [CONFLICTO] });
      else if (r.tipo === "fallo")
        await alTerminar({ tipo: "aviso", lineas: [r.mensaje] });
      else await alTerminar({ tipo: "ok", lineas: [textoOk] });
    } catch (error) {
      await alTerminar({ tipo: "aviso", lineas: [mensajeDe(error)] });
    } finally {
      setOcupado(false);
    }
  }

  // Subir y quitar una foto siguen los mismos pasos
  async function cambiarFoto(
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
      await alTerminar({ tipo: "aviso", lineas: [mensajeDe(error)] });
    } finally {
      setOcupado(false);
      setSubiendo(null);
    }
  }

  function subirFoto(cual: CualFoto, archivo: File) {
    setSubiendo(cual);
    cambiarFoto(
      () => subirFotoModelo(detalle, cual, archivo),
      fila.estado === "web"
        ? `Foto guardada. Ya se ve en la ficha de ${fila.codigo}.`
        : `Foto guardada. Se verá cuando muestres ${fila.codigo} en la web.`,
    );
  }

  async function quitarAccesorio(pieza: Pieza, marcar: boolean) {
    setOcupado(true);
    alEmpezar();
    try {
      await quitarPieza(fila.id, pieza.accesorioId);
      if (marcar) {
        const r = await marcarSinEquipamiento(fila.id, fila.actualizadoEn);
        if (r === "conflicto") {
          await alTerminar({
            tipo: "aviso",
            lineas: [
              `Se quitó ${pieza.nombre}, pero otra persona cambió este modelo y no se marcó «no lleva equipamiento». Ya se cargó la versión nueva: márcalo tú si hace falta.`,
            ],
          });
          return;
        }
      }
      await alTerminar({
        tipo: "ok",
        lineas: [
          `Quitaste ${pieza.nombre} de ${fila.codigo}.${
            fila.estado === "web" ? " Sale en la web en 5 a 15 minutos." : ""
          }`,
        ],
      });
    } catch (error) {
      await alTerminar({ tipo: "aviso", lineas: [mensajeDe(error)] });
    } finally {
      setOcupado(false);
    }
  }

  function descartar() {
    setDatos(detalle.datos);
    setUsos(detalle.usos);
    setErrores({});
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl leading-tight font-bold">{fila.codigo}</h1>
          <EtiquetaEstado estado={fila.estado} />
        </div>
        <p className="text-[15px] leading-normal text-[#3D4F63]">
          {detalle.titulo} - actualizado el {fechaCorta(fila.actualizadoEn)}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <form onSubmit={guardar} noValidate className="flex flex-col gap-6">
          <Tarjeta
            titulo="Configuración"
            ayuda="No se cambia. Si necesitas otra configuración, crea un modelo nuevo."
          >
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
              {detalle.configuracion.map((c) => (
                <div key={c.etiqueta} className="flex flex-col gap-0.5">
                  <dt className="text-[13px] text-[#4B5D70]">{c.etiqueta}</dt>
                  <dd className="text-[15px] font-semibold">{c.valor}</dd>
                </div>
              ))}
            </dl>
          </Tarjeta>

          <Tarjeta titulo="Datos del modelo">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo
                id="erp"
                etiqueta="Código ERP"
                ayuda="Obligatorio para mostrarlo en la web. Se escribe en mayúsculas y sin espacios."
                error={errores.erp}
              >
                <CampoTexto
                  id="erp"
                  valor={datos.erp}
                  alCambiar={(v) => cambiar("erp", v)}
                  alPerderFoco={() => cambiar("erp", normalizarErp(datos.erp))}
                  error={errores.erp}
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={40}
                />
              </Campo>

              <Campo id="peso" etiqueta="Peso (kg)" error={errores.peso}>
                <CampoTexto
                  id="peso"
                  valor={datos.peso}
                  alCambiar={(v) => cambiar("peso", v)}
                  error={errores.peso}
                  inputMode="decimal"
                  autoComplete="off"
                />
                <CasillaTexto
                  id="peso-por-confirmar"
                  marcada={datos.pesoPorConfirmar}
                  alCambiar={(m) => cambiar("pesoPorConfirmar", m)}
                  texto="Por confirmar con ventas"
                />
              </Campo>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[14px] font-semibold">Disponibilidad</span>
              <Opciones
                nombre="disponibilidad"
                etiqueta="Disponibilidad"
                valor={datos.disponibilidad}
                opciones={OPCIONES_DISPONIBILIDAD}
                alCambiar={(v) => cambiar("disponibilidad", v)}
              />
            </div>

            <Campo
              id="nota"
              etiqueta="Nota interna"
              ayuda="Solo la ve el equipo. No se muestra en la web."
              error={errores.nota}
            >
              <textarea
                id="nota"
                value={datos.nota}
                onChange={(e) => cambiar("nota", e.target.value)}
                rows={3}
                aria-invalid={errores.nota ? true : undefined}
                className={`${CAMPO} h-auto min-h-24 py-3`}
              />
            </Campo>
          </Tarjeta>

          <Tarjeta
            titulo="Usos"
            ayuda="Dónde conviene este motor. Solo se muestran en la web los usos de rubros encendidos."
          >
            <ul className="flex flex-col divide-y divide-[#EDF3F9]">
              {usos.map((u) => (
                <li
                  key={u.id}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[15px] font-semibold">
                      {u.nombre}
                    </span>
                    {!u.activo && (
                      <span className="text-[13px] text-[#4B5D70]">
                        Aún no se muestra en la web
                      </span>
                    )}
                  </div>
                  <Opciones
                    nombre={`uso-${u.id}`}
                    etiqueta={`Nivel para ${u.nombre}`}
                    valor={u.nivel}
                    opciones={NIVELES}
                    alCambiar={(n) => elegirNivel(u.id, n)}
                  />
                </li>
              ))}
            </ul>
            {sinUsoRecomendado && (
              <p
                role="status"
                className="rounded-lg bg-[#FFF4DB] px-3 py-2.5 text-[14px] leading-snug text-[#5C3B00]"
              >
                Este modelo está en la web y se quedaría sin un uso recomendado
                en un rubro encendido. Se guarda igual, pero en Modelos saldrá
                como incompleto.
              </p>
            )}
          </Tarjeta>

          <FotosPotencia
            fila={detalle.fotos}
            dePotencia={detalle.fotos.dePotencia}
            subiendo={subiendo}
            bloqueado={ocupado}
            sinGuardar={sinGuardar}
            alSubir={subirFoto}
            alQuitar={setQuitando}
          />

          <Tarjeta
            titulo="Equipamiento"
            ayuda="Cada accesorio tiene su propio tipo en cada modelo. Los cambios de esta lista se guardan al instante."
          >
            <EquipamientoModelo
              piezas={detalle.piezas}
              bloqueado={sinGuardar || ocupado}
              motivoBloqueo={
                sinGuardar
                  ? "Guarda o descarta los cambios de arriba para editar el equipamiento."
                  : null
              }
              alAgregar={() => setVentanaEquipo({ tipo: "agregar" })}
              alCambiar={(pieza) =>
                setVentanaEquipo({ tipo: "cambiar", pieza })
              }
              alQuitar={(pieza) => setVentanaEquipo({ tipo: "quitar", pieza })}
            />
            <CasillaTexto
              id="sin-equipamiento"
              marcada={datos.sinEquipamiento}
              alCambiar={(m) => cambiar("sinEquipamiento", m)}
              texto="Este modelo no lleva equipamiento"
            />
          </Tarjeta>

          {!archivado && (
            <Tarjeta
              titulo="Retirar este modelo"
              ayuda="Archivar lo saca de la web y de la lista de activos. No se borra y se puede restaurar."
            >
              <div>
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => setArchivando(true)}
                  className={BOTON_SECUNDARIO}
                >
                  Archivar modelo
                </button>
              </div>
            </Tarjeta>
          )}

          {/* La barra se queda abajo de la pantalla mientras hay cambios sin guardar */}
          <div
            className={`sticky bottom-0 -mx-5 flex flex-col gap-2 border-t border-guirose-espuma-fuerte bg-[#F4F8FC]/95 px-5 py-3 backdrop-blur sm:flex-row sm:items-center md:-mx-10 md:px-10 lg:mx-0 lg:rounded-xl lg:border ${
              sinGuardar ? "" : "hidden"
            }`}
          >
            <p className="flex-1 text-[14px] font-semibold text-[#5C3B00]">
              Tienes cambios sin guardar.
            </p>
            <button
              type="button"
              onClick={descartar}
              disabled={ocupado}
              className={BOTON_SECUNDARIO}
            >
              Descartar
            </button>
            <button
              type="submit"
              disabled={ocupado}
              className={BOTON_PRINCIPAL}
            >
              {ocupado ? "Guardando..." : "Guardar cambios"}
            </button>
          </div>
        </form>

        <aside className="flex flex-col gap-4 rounded-[14px] border border-guirose-espuma-fuerte bg-white p-5 lg:sticky lg:top-6">
          <h2 className="text-[18px] leading-tight font-bold">
            {archivado ? "Modelo archivado" : "Mostrar en la web"}
          </h2>

          {archivado ? (
            <p className="text-[14px] leading-snug text-[#4B5D70]">
              No se ve en la web ni entra en las cotizaciones. Al restaurarlo
              vuelve como borrador.
            </p>
          ) : (
            <>
              <p className="text-[14px] font-semibold">Listo para la web</p>
              <ListaParaLaWeb pasos={pasos} />
              {sinGuardar && (
                <p className="text-[13px] leading-snug text-[#5C3B00]">
                  La lista se actualiza al guardar los cambios.
                </p>
              )}
            </>
          )}

          {fila.estado === "borrador" && (
            <>
              <button
                type="button"
                disabled={ocupado || sinGuardar || !permiso.mostrar}
                onClick={() =>
                  aplicar(
                    { tipo: "mostrar" },
                    "El modelo se muestra en la web. Se publica solo en 5 a 15 minutos.",
                  )
                }
                className={BOTON_PRINCIPAL}
              >
                Mostrar en la web
              </button>
              {!permiso.mostrar && permiso.motivoMostrar && (
                <p className="text-[13px] leading-snug text-[#4B5D70]">
                  {permiso.motivoMostrar}
                </p>
              )}
              {sinGuardar && permiso.mostrar && (
                <p className="text-[13px] leading-snug text-[#4B5D70]">
                  Guarda los cambios para poder mostrarlo.
                </p>
              )}
            </>
          )}

          {fila.estado === "web" && (
            <button
              type="button"
              disabled={ocupado || sinGuardar}
              onClick={() =>
                aplicar(
                  { tipo: "quitarWeb" },
                  "El modelo salió de la web. Se actualiza solo en 5 a 15 minutos.",
                )
              }
              className={BOTON_SECUNDARIO}
            >
              Quitar de la web
            </button>
          )}

          {archivado && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() =>
                aplicar(
                  { tipo: "restaurar" },
                  "Modelo restaurado como borrador.",
                )
              }
              className={BOTON_PRINCIPAL}
            >
              Restaurar como borrador
            </button>
          )}

          <p className="text-[13px] leading-snug text-[#4B5D70]">
            Los cambios guardados salen en la web en 5 a 15 minutos.
          </p>
        </aside>
      </div>

      {/* Las ventanas de equipamiento van fuera del <form>: así Enter no guarda el formulario */}
      {ventanaEquipo &&
        (ventanaEquipo.tipo === "quitar" ? (
          <DialogoQuitar
            pieza={ventanaEquipo.pieza}
            codigo={fila.codigo}
            esUltima={detalle.piezas.length === 1}
            enWeb={fila.estado === "web"}
            yaMarcado={detalle.datos.sinEquipamiento}
            alCerrar={() => setVentanaEquipo(null)}
            alConfirmar={(marcar) =>
              quitarAccesorio(ventanaEquipo.pieza, marcar)
            }
          />
        ) : (
          <DialogoAccesorio
            modo={ventanaEquipo}
            modelo={{
              id: fila.id,
              codigo: fila.codigo,
              enWeb: fila.estado === "web",
            }}
            piezas={detalle.piezas}
            alCerrar={() => setVentanaEquipo(null)}
            alGuardar={alTerminar}
          />
        ))}

      {quitando && (
        <DialogoConfirmar
          titulo={`¿Usar la foto ${quitando === "motor" ? "1" : "2"} de ${detalle.fotos.hp} HP?`}
          texto={`${fila.codigo} dejará de usar su foto propia y mostrará la de su potencia.`}
          boton={`Usar la de ${detalle.fotos.hp} HP`}
          alCerrar={() => setQuitando(null)}
          alConfirmar={() =>
            cambiarFoto(
              () => quitarFotoModelo(detalle, quitando),
              `Listo. ${fila.codigo} vuelve a usar la foto de ${detalle.fotos.hp} HP.`,
            )
          }
        />
      )}

      {archivando && (
        <DialogoArchivar
          codigo={fila.codigo}
          enWeb={fila.estado === "web"}
          alCerrar={() => setArchivando(false)}
          alConfirmar={() => aplicar({ tipo: "archivar" }, "Modelo archivado.")}
        />
      )}
    </div>
  );
}