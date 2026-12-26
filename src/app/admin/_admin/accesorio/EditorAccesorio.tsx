"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { mensajeDe } from "@/panel/acceso";
import {
  cambiarActivo,
  crearAccesorio,
  DATOS_VACIOS,
  datosDe,
  enMetros,
  guardarAccesorio,
  leerPies,
  mismosDatos,
  nombreFamilia,
  textoAccesorio,
  tituloSistema,
  validar,
  type DatosAccesorio,
  type DetalleAccesorio,
  type Errores,
  type Material,
} from "@/panel/accesorios";
import { textoTipo, type Categoria } from "@/panel/equipamiento";
import type { Aviso } from "@/panel/loteModelos";
import { siglaTipo } from "@/panel/modelos";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, CAMPO } from "../precios/clases";
import { EtiquetaActivo } from "../accesorios/FilaAccesorios";
import { Campo, CampoTexto, CasillaTexto, Opciones, Tarjeta } from "../editar/piezasEditor";
import DialogoArchivarAccesorio from "./DialogoArchivarAccesorio";
import { fotoDelSitio } from "@/contenido/accesorios";
import { fotoStorage } from "@/contenido/fotos";
import {
  ponerFotoAlNuevo,
  prepararFotoAccesorio,
  quitarFotoAccesorio,
  subirFotoAccesorio,
} from "@/panel/fotoAccesorio";
import TarjetaFoto, { type EstadoFoto } from "./TarjetaFoto";

type Props = {
  detalle: DetalleAccesorio;
  alEmpezar: () => void;
  // Solo muestra un mensaje; lo escrito en el formulario se queda
  alAviso: (aviso: Aviso) => void;
  // Vuelve a leer el accesorio y muestra el mensaje
  alTerminar: (aviso: Aviso) => Promise<void>;
  // Un accesorio nuevo ya se creó: la pantalla pasa a editarlo
  alCrear: (id: number, fotoFallida?: string) => void;
};

const CONFLICTO =
  "Otra persona cambió este accesorio antes que tú, así que no se guardó nada. Ya se cargó la versión nueva: revisa y vuelve a intentar.";

const MATERIALES: { clave: "" | Material; texto: string }[] = [
  { clave: "", texto: "Sin indicar" },
  { clave: "aluminio", texto: "Aluminio" },
  { clave: "acero-inox", texto: "Acero inoxidable" },
];

const TEXTAREA = `${CAMPO} h-auto min-h-24 resize-y py-3 leading-snug`;

export default function EditorAccesorio({
  detalle,
  alEmpezar,
  alAviso,
  alTerminar,
  alCrear,
}: Props) {
  const { fila, familias, modelos } = detalle;
  const esNuevo = fila === null;
  const [datos, setDatos] = useState<DatosAccesorio>(
    fila ? datosDe(fila) : DATOS_VACIOS,
  );
  const [errores, setErrores] = useState<Errores>({});
  const [ocupado, setOcupado] = useState(false);
  const [archivando, setArchivando] = useState(false);

  const [fotoNueva, setFotoNueva] = useState<{
    copia: Blob;
    vista: string;
  } | null>(null);
  const [trabajoFoto, setTrabajoFoto] = useState<string | null>(null);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const vistaNueva = fotoNueva?.vista;

  useEffect(
    () => () => {
      if (vistaNueva) URL.revokeObjectURL(vistaNueva);
    },
    [vistaNueva],
  );

  // La imagen que ya trae el sitio para este accesorio, si tiene
  const delSitio = fotoDelSitio(fila?.descripcion ?? datos.descripcion.trim());

  const sinGuardar = useMemo(
    () => (fila ? !mismosDatos(datosDe(fila), datos) : true),
    [fila, datos],
  );
  const archivado = fila !== null && !fila.activo;
  const sistema = familias.find((f) => f.familia === datos.familia);

  // Así se verá el nombre en la web, calculado con la misma regla que la base de datos
  const pies = leerPies(datos.pies);
  const vistaPrevia = textoAccesorio(
    datos.nombre,
    datos.descripcion || (fila?.descripcion ?? ""),
    datos.marca,
    datos.variante,
    pies ?? null,
  );

  function cambiar<K extends keyof DatosAccesorio>(
    campo: K,
    valor: DatosAccesorio[K],
  ) {
    setDatos((antes) => {
      const nuevo = { ...antes, [campo]: valor };
      // El material solo existe para hélices
      if (campo === "familia" && valor !== "helice") nuevo.material = "";
      return nuevo;
    });
    setErrores((antes) => ({
      ...antes,
      [campo]: undefined,
      ...(campo === "porPie" ? { pies: undefined } : {}),
    }));
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const encontrados = validar(datos, esNuevo);
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    setOcupado(true);
    alEmpezar();
    try {
      if (fila === null) {
        alCrear(await crearAccesorio(datos));
        const id = await crearAccesorio(datos);
        let fotoFallida: string | undefined;
        if (fotoNueva) {
          try {
            await ponerFotoAlNuevo(id, fotoNueva.copia);
          } catch (error) {
            // el accesorio ya existe se avisa y la foto se sube al editarlo
            fotoFallida = mensajeDe(error);
          }
        }
        alCrear(id, fotoFallida);
        return;
      }
      const r = await guardarAccesorio(fila, datos);
      await alTerminar(
        r === "conflicto"
          ? { tipo: "aviso", lineas: [CONFLICTO] }
          : {
              tipo: "ok",
              lineas: ["Cambios guardados. Ya se ven en la web."],
            },
      );
    } catch (error) {
      alAviso({ tipo: "aviso", lineas: [mensajeDe(error)] });
    } finally {
      setOcupado(false);
    }
  }

  async function elegirFoto(archivo: File) {
    setErrorFoto(null);
    setTrabajoFoto(fila ? "Subiendo foto…" : "Revisando foto…");
    setOcupado(true);
    alEmpezar();
    try {
      if (!fila) {
        const copia = await prepararFotoAccesorio(archivo);
        setFotoNueva({ copia, vista: URL.createObjectURL(copia) });
        return;
      }
      const r = await subirFotoAccesorio(fila, archivo);
      await alTerminar(
        r === "conflicto"
          ? { tipo: "aviso", lineas: [CONFLICTO] }
          : { tipo: "ok", lineas: ["Foto guardada. Ya se ve en la web."] },
      );
    } catch (error) {
      setErrorFoto(mensajeDe(error));
    } finally {
      setTrabajoFoto(null);
      setOcupado(false);
    }
  }

  async function quitarFoto() {
    setErrorFoto(null);
    if (!fila) {
      setFotoNueva(null);
      return;
    }
    setTrabajoFoto("Quitando foto…");
    setOcupado(true);
    alEmpezar();
    try {
      const r = await quitarFotoAccesorio(fila);
      await alTerminar(
        r === "conflicto"
          ? { tipo: "aviso", lineas: [CONFLICTO] }
          : {
              tipo: "ok",
              lineas: [
                delSitio
                  ? "Foto quitada. Vuelve a verse la del sitio."
                  : "Foto quitada. Ahora se ve un ícono de caja.",
              ],
            },
      );
    } catch (error) {
      setErrorFoto(mensajeDe(error));
    } finally {
      setTrabajoFoto(null);
      setOcupado(false);
    }
  }

  async function cambiarEstado(activo: boolean) {
    if (!fila) return;
    setOcupado(true);
    alEmpezar();
    try {
      const r = await cambiarActivo(fila, activo);
      await alTerminar(
        r === "conflicto"
          ? { tipo: "aviso", lineas: [CONFLICTO] }
          : {
              tipo: "ok",
              lineas: [
                activo
                  ? "Accesorio restaurado."
                  : "Accesorio archivado. Ya no se ve en la web.",
              ],
            },
      );
    } catch (error) {
      alAviso({ tipo: "aviso", lineas: [mensajeDe(error)] });
    } finally {
      setOcupado(false);
    }
  }

  function descartar() {
    setDatos(fila ? datosDe(fila) : DATOS_VACIOS);
    setErrores({});
  }

  const estadoFoto: EstadoFoto = fotoNueva
    ? "lista"
    : fila?.foto
      ? "cargada"
      : delSitio
        ? "sitio"
        : "falta";

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-3xl leading-tight font-bold">
          {esNuevo ? "Nuevo accesorio" : fila.texto}
        </h1>
        {fila && (
          <div className="flex flex-wrap items-center gap-2 text-[14px] text-[#4B5D70]">
            <EtiquetaActivo activo={fila.activo} />
            <span>{nombreFamilia(fila.familia)}</span>
          </div>
        )}
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form onSubmit={guardar} noValidate className="flex flex-col gap-5">
          <Tarjeta
            titulo="Nombre en la web"
            ayuda="El nombre se arma solo con estos datos. Así lo ve el cliente en el equipamiento."
          >
            <Campo
              id="nombre"
              etiqueta="Nombre"
              ayuda="Por ejemplo: Cable de aceleración y cambios"
              error={errores.nombre}
            >
              <CampoTexto
                id="nombre"
                valor={datos.nombre}
                alCambiar={(v) => cambiar("nombre", v)}
                error={errores.nombre}
                autoComplete="off"
              />
            </Campo>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo
                id="marca"
                etiqueta="Marca (opcional)"
                error={errores.marca}
              >
                <CampoTexto
                  id="marca"
                  valor={datos.marca}
                  alCambiar={(v) => cambiar("marca", v)}
                  error={errores.marca}
                  autoComplete="off"
                />
              </Campo>
              <Campo
                id="variante"
                etiqueta="Medida o variante (opcional)"
                ayuda="Por ejemplo: 70A / 13 placas, 3/8″, Gen II"
                error={errores.variante}
              >
                <CampoTexto
                  id="variante"
                  valor={datos.variante}
                  alCambiar={(v) => cambiar("variante", v)}
                  error={errores.variante}
                  autoComplete="off"
                />
              </Campo>
            </div>
            <Campo
              id="pies"
              etiqueta="Largo en pies (opcional)"
              ayuda={
                pies
                  ? `Equivale a ${enMetros(pies)}.`
                  : "Déjalo vacío si no tiene largo."
              }
              error={errores.pies}
            >
              <div className="max-w-40">
                <CampoTexto
                  id="pies"
                  valor={datos.pies}
                  alCambiar={(v) => cambiar("pies", v)}
                  error={errores.pies}
                  inputMode="decimal"
                  autoComplete="off"
                />
              </div>
            </Campo>
            <div
              className={`flex flex-col rounded-[10px] border-2 px-4 py-2.5 ${
                datos.porPie
                  ? "border-guirose-azul"
                  : "border-guirose-espuma-fuerte"
              }`}
            >
              <CasillaTexto
                id="por-pie"
                marcada={datos.porPie}
                alCambiar={(v) => cambiar("porPie", v)}
                texto="Se vende por pie"
              />
              <p className="text-[13px] leading-snug text-[#4B5D70]">
                {datos.porPie && pies
                  ? `En la cotización saldrá con cantidad ${pies} y el precio de un pie.`
                  : "Márcalo solo si el ERP le pone precio a cada pie. Un cable que se vende por pieza no va marcado."}
              </p>
            </div>
            <div className="rounded-[10px] bg-guirose-espuma px-4 py-3">
              <p className="text-[13px] font-semibold text-[#3D4F63]">
                Así se verá en la web
              </p>
              <p className="text-[16px] font-bold text-guirose-marino">
                {datos.nombre.trim() ||
                datos.descripcion.trim() ||
                fila?.descripcion
                  ? vistaPrevia
                  : "Escribe el nombre para ver cómo queda"}
              </p>
            </div>
          </Tarjeta>

          <TarjetaFoto
            esNuevo={esNuevo}
            imagen={vistaNueva ?? fotoStorage(fila?.foto) ?? delSitio}
            estado={estadoFoto}
            hayDelSitio={delSitio !== undefined}
            trabajando={trabajoFoto}
            bloqueado={ocupado}
            sinGuardar={!esNuevo && sinGuardar}
            error={errorFoto}
            alElegir={elegirFoto}
            alQuitar={quitarFoto}
          />

          <Tarjeta
            titulo="Registro y familia"
            ayuda="El código ERP es el que usa ventas. La familia decide dónde aparece en el equipamiento."
          >
            <Campo
              id="erp"
              etiqueta="Código ERP"
              ayuda="Déjalo vacío si el ERP todavía no lo tiene. Se escribe en mayúsculas."
              error={errores.erp}
            >
              <div className="max-w-xs">
                <CampoTexto
                  id="erp"
                  valor={datos.erp}
                  alCambiar={(v) => cambiar("erp", v.toUpperCase())}
                  error={errores.erp}
                  autoComplete="off"
                />
              </div>
            </Campo>
            <Campo
              id="familia"
              etiqueta="Familia"
              ayuda={
                sistema
                  ? `Se muestra en: ${tituloSistema(sistema.sistema)}.`
                  : undefined
              }
              error={errores.familia}
            >
              <select
                id="familia"
                value={datos.familia}
                onChange={(e) => cambiar("familia", e.target.value)}
                aria-invalid={errores.familia ? true : undefined}
                aria-describedby={
                  errores.familia ? "familia-error" : "familia-ayuda"
                }
                className={`${CAMPO} max-w-sm`}
              >
                <option value="">Elige una familia</option>
                {familias.map((f) => (
                  <option key={f.familia} value={f.familia}>
                    {nombreFamilia(f.familia)}
                  </option>
                ))}
              </select>
            </Campo>
            {datos.familia === "helice" && (
              <div className="flex flex-col gap-1.5">
                <span className="text-[14px] font-semibold">Material</span>
                <Opciones
                  nombre="material"
                  etiqueta="Material de la hélice"
                  valor={datos.material}
                  opciones={MATERIALES}
                  alCambiar={(v) => cambiar("material", v)}
                />
              </div>
            )}
            {esNuevo ? (
              <Campo
                id="descripcion"
                etiqueta="Descripción del ERP"
                ayuda="Cópiala tal como está en el ERP. Es la llave del accesorio: después no se puede cambiar."
                error={errores.descripcion}
              >
                <CampoTexto
                  id="descripcion"
                  valor={datos.descripcion}
                  alCambiar={(v) => cambiar("descripcion", v)}
                  error={errores.descripcion}
                  autoComplete="off"
                />
              </Campo>
            ) : (
              <div className="flex flex-col gap-1">
                <span className="text-[14px] font-semibold">
                  Descripción del ERP
                </span>
                <p className="text-[15px] leading-snug">{fila.descripcion}</p>
                <p className="text-[13px] leading-snug text-[#4B5D70]">
                  Solo se ve aquí. No se puede cambiar porque identifica al
                  accesorio en el catálogo.
                </p>
              </div>
            )}
            <Campo
              id="nota"
              etiqueta="Nota interna (opcional)"
              ayuda="Solo la ve el equipo; no sale en la web."
              error={errores.nota}
            >
              <textarea
                id="nota"
                value={datos.nota}
                onChange={(e) => cambiar("nota", e.target.value)}
                aria-invalid={errores.nota ? true : undefined}
                aria-describedby={errores.nota ? "nota-error" : "nota-ayuda"}
                className={TEXTAREA}
              />
            </Campo>
          </Tarjeta>

          {fila && !archivado && (
            <Tarjeta
              titulo="Retirar este accesorio"
              ayuda="Archivar lo saca de la web y de las cotizaciones nuevas. No se borra y se puede restaurar."
            >
              <div className="flex flex-col items-start gap-2">
                <button
                  type="button"
                  disabled={ocupado || sinGuardar}
                  onClick={() => setArchivando(true)}
                  className={BOTON_SECUNDARIO}
                >
                  Archivar accesorio
                </button>
                {sinGuardar && (
                  <p className="text-[13px] leading-snug text-[#4B5D70]">
                    Guarda o descarta los cambios para poder archivarlo.
                  </p>
                )}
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
              {esNuevo
                ? "Este accesorio todavía no se creó."
                : "Tienes cambios sin guardar."}
            </p>
            {esNuevo ? (
              <Link href="/admin/accesorios" className={BOTON_SECUNDARIO}>
                Cancelar
              </Link>
            ) : (
              <button
                type="button"
                onClick={descartar}
                disabled={ocupado}
                className={BOTON_SECUNDARIO}
              >
                Descartar
              </button>
            )}
            <button
              type="submit"
              disabled={ocupado}
              className={BOTON_PRINCIPAL}
            >
              {ocupado
                ? "Guardando..."
                : esNuevo
                  ? "Crear accesorio"
                  : "Guardar cambios"}
            </button>
          </div>
        </form>

        <aside className="flex flex-col gap-4 rounded-[14px] border border-guirose-espuma-fuerte bg-white p-5 lg:sticky lg:top-6">
          {fila ? (
            <>
              <h2 className="text-[18px] leading-tight font-bold">
                {modelos.length === 0
                  ? "No está en ningún modelo"
                  : modelos.length === 1
                    ? "Está en 1 modelo"
                    : `Está en ${modelos.length} modelos`}
              </h2>
              {modelos.length > 0 && (
                <ul className="flex flex-col">
                  {modelos.map((m) => (
                    <li
                      key={m.modeloId}
                      className="flex items-center justify-between gap-3 border-b border-guirose-espuma-fuerte last:border-b-0"
                    >
                      <Link
                        href={`/admin/modelo?id=${m.modeloId}`}
                        className="inline-flex min-h-11 items-center text-[15px] font-semibold text-guirose-accion hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
                      >
                        {m.codigo} ({siglaTipo(m.tipo)})
                      </Link>
                      <span className="text-[13px] text-[#4B5D70]">
                        {textoTipo(m.categoria as Categoria)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {archivado && (
                <>
                  <p className="text-[14px] leading-snug text-[#4B5D70]">
                    Está archivado: no se ve en la web ni entra en las
                    cotizaciones nuevas.
                  </p>
                  <button
                    type="button"
                    disabled={ocupado || sinGuardar}
                    onClick={() => cambiarEstado(true)}
                    className={BOTON_PRINCIPAL}
                  >
                    Restaurar accesorio
                  </button>
                  {sinGuardar && (
                    <p className="text-[13px] leading-snug text-[#4B5D70]">
                      Guarda o descarta los cambios para poder restaurarlo.
                    </p>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <h2 className="text-[18px] leading-tight font-bold">
                Después de crearlo
              </h2>
              <p className="text-[14px] leading-snug text-[#4B5D70]">
                El accesorio queda activo, pero todavía no está en ningún
                modelo. Agrégalo desde el equipamiento de cada modelo.
              </p>
            </>
          )}
          <p className="text-[13px] leading-snug text-[#4B5D70]">
            Los cambios guardados se ven al momento en la web.
          </p>
        </aside>
      </div>

      {archivando && fila && (
        <DialogoArchivarAccesorio
          nombre={fila.texto}
          enModelos={fila.enModelos}
          alCerrar={() => setArchivando(false)}
          alConfirmar={() => cambiarEstado(false)}
        />
      )}
    </div>
  );
}