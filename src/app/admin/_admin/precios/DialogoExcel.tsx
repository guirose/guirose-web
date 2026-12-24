"use client";

import { useEffect, useId, useRef, useState } from "react";
import { WarningIcon } from "@phosphor-icons/react/ssr";
import { mensajeDe } from "@/panel/acceso";
import {
  filasParaGuardar,
  type Cambio,
  type VistaPrevia,
} from "@/panel/excelPrecios";
import { guardarCargaExcel, soles } from "@/panel/precios";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, VENTANA_ANCHA } from "./clases";

type Props = {
  vista: VistaPrevia;
  nombreArchivo: string;
  alCerrar: () => void;
  alGuardar: (lote: number | null, guardados: number) => void;
};

function plural(n: number, uno: string, varios: string): string {
  return n === 1 ? `1 ${uno}` : `${n} ${varios}`;
}

// Muestra qué cambiaría el Excel y guarda solo cuando la persona confirma
export default function DialogoExcel({
  vista,
  nombreArchivo,
  alCerrar,
  alGuardar,
}: Props) {
  const ventana = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialogo = ventana.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  async function confirmar() {
    setEnviando(true);
    setError(null);
    try {
      const r = await guardarCargaExcel(filasParaGuardar(vista), nombreArchivo);
      alGuardar(r.lote, r.guardados);
      ventana.current?.close();
    } catch (e) {
      setError(mensajeDe(e));
      setEnviando(false);
    }
  }

  const hayCambios = vista.cambios.length > 0;
  const nada = !hayCambios && vista.sinCambios === 0;
  const alertas = vista.cambios.filter((c) => c.alerta).length;
  const fuera = Object.entries(vista.fueraDelCatalogo);
  const totalFuera = fuera.reduce((suma, [, n]) => suma + n, 0);

  return (
    <dialog
      ref={ventana}
      aria-labelledby={`${id}-titulo`}
      onClose={alCerrar}
      onCancel={(e) => enviando && e.preventDefault()}
      className={VENTANA_ANCHA}
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <h2
            id={`${id}-titulo`}
            className="text-[20px] leading-tight font-bold text-guirose-marino"
          >
            Vista previa de la carga
          </h2>
          <p className="text-[14px] leading-normal text-[#3D4F63]">
            Archivo: {nombreArchivo}. Todavía no se guardó nada.
          </p>
        </div>

        <p className="rounded-lg bg-guirose-espuma px-3.5 py-3 text-[14px] leading-normal text-guirose-marino">
          Tipo de cambio del archivo:{" "}
          <strong>{vista.tipoCambio.toFixed(2)}</strong>. Cada precio en dólares
          se multiplica por ese número y queda en soles con IGV.
          {vista.conEspecial > 0 && (
            <>
              {" "}
              {plural(
                vista.conEspecial,
                "producto trae precio especial",
                "productos traen precio especial",
              )}
              : se guarda ese precio en lugar del normal.
            </>
          )}
        </p>

        {nada ? (
          <p
            role="alert"
            className="rounded-lg bg-[#FDECEC] px-3.5 py-3 text-[14px] leading-normal font-medium text-[#7A1A12]"
          >
            Ningún código del archivo coincide con el catálogo. Revisa que sea
            el archivo correcto.
          </p>
        ) : (
          <p className="text-[15px] leading-normal">
            <strong>
              {plural(
                vista.cambios.length,
                "producto cambia",
                "productos cambian",
              )}
            </strong>
            {alertas > 0 && <>, {alertas} con aviso</>}.{" "}
            {plural(vista.sinCambios, "producto sigue", "productos siguen")}{" "}
            igual.
          </p>
        )}

        <Avisos vista={vista} totalFuera={totalFuera} fuera={fuera} />

        {hayCambios && (
          <ul className="flex flex-col divide-y divide-[#EDF3F9] rounded-xl border border-guirose-espuma-fuerte">
            {vista.cambios.map((c) => (
              <FilaCambio key={`${c.fila.tipo}-${c.fila.id}`} cambio={c} />
            ))}
          </ul>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-[#FDECEC] px-3 py-2.5 text-[14px] leading-normal font-medium text-[#7A1A12]"
          >
            {error}
          </p>
        )}

        <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-col-reverse gap-2 border-t border-guirose-espuma-fuerte bg-white px-5 py-4 sm:-mx-6 sm:-mb-6 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            disabled={enviando}
            onClick={() => ventana.current?.close()}
            className={BOTON_SECUNDARIO}
          >
            {hayCambios ? "Cancelar" : "Cerrar"}
          </button>
          {hayCambios && (
            <button
              type="button"
              disabled={enviando}
              onClick={confirmar}
              className={BOTON_PRINCIPAL}
            >
              {enviando
                ? "Guardando…"
                : `Guardar ${plural(vista.cambios.length, "cambio", "cambios")}`}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}

function Avisos({
  vista,
  totalFuera,
  fuera,
}: {
  vista: VistaPrevia;
  totalFuera: number;
  fuera: [string, number][];
}) {
  const avisos: string[] = [];
  const faltan = vista.faltanEnArchivo.length;
  if (faltan > 0)
    avisos.push(
      faltan === 1
        ? "1 producto del catálogo no aparece en el archivo y conserva su precio actual."
        : `${faltan} productos del catálogo no aparecen en el archivo y conservan su precio actual.`,
    );
  if (vista.sinCodigoErp > 0)
    avisos.push(
      `${plural(vista.sinCodigoErp, "producto del catálogo no tiene", "productos del catálogo no tienen")} código ERP, así que no se pueden cruzar con el archivo.`,
    );
  if (totalFuera > 0) {
    const detalle = fuera
      .map(([familia, n]) => `${familia.toLowerCase()}: ${n}`)
      .join(", ");
    avisos.push(
      totalFuera === 1
        ? `El archivo trae 1 producto que no está en el catálogo y se ignora (${detalle}).`
        : `El archivo trae ${totalFuera} productos que no están en el catálogo y se ignoran (${detalle}).`,
    );
  }
  if (vista.especialesDescartados > 0)
    avisos.push(
      `${plural(vista.especialesDescartados, "precio especial no es menor", "precios especiales no son menores")} al normal y se ignoró: se usó el precio normal.`,
    );
  if (vista.sinLargo.length > 0)
    avisos.push(
      `Se venden por pie, pero les falta el largo y no se cambió su precio: ${vista.sinLargo.map((f) => f.nombre).join(", ")}. Complétalo en Accesorios y vuelve a cargar el archivo.`,
    );
  if (vista.sinMarcar.length > 0)
    avisos.push(
      `El archivo les pone precio por pie, pero no están marcados así: ${vista.sinMarcar.map((f) => f.nombre).join(", ")}. Marca «Se vende por pie» en Accesorios para que la cotización muestre los pies en la cantidad.`,
    );
  if (vista.repetidos > 0)
    avisos.push(
      `${plural(vista.repetidos, "código repetido", "códigos repetidos")} en el archivo: se usó la primera fila de cada uno.`,
    );
  if (vista.otraMoneda > 0)
    avisos.push(
      `${plural(vista.otraMoneda, "fila no está", "filas no están")} en dólares y se saltó.`,
    );
  if (avisos.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[#F2D49A] bg-[#FFF4DB] px-3.5 py-3 text-[14px] leading-normal text-[#5C3B00]">
      <p className="font-semibold">Para que lo sepas</p>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {avisos.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      {vista.faltanEnArchivo.length > 0 && (
        <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul">
            Ver los que no aparecen
          </summary>
          <ul className="flex list-disc flex-col gap-1 pl-5 pb-1">
            {vista.faltanEnArchivo.map((f) => (
              <li key={`${f.tipo}-${f.id}`}>
                {f.nombre} ({f.erpId})
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function textoStock(n: number | null): string {
  return n === null ? "sin dato" : String(n);
}

function FilaCambio({ cambio: c }: { cambio: Cambio }) {
  return (
    <li className="flex flex-col gap-1 px-3.5 py-3">
      <p className="text-[15px] leading-snug">
        <span className="font-bold">{c.fila.nombre}</span>{" "}
        <span className="text-[13px] text-[#4B5D70]">({c.fila.erpId})</span>
      </p>
      {c.precioNuevo !== null && (
        <p className="text-[14px] leading-normal tabular-nums">
          Precio:{" "}
          {c.precioAntes === null
            ? `nuevo, ${soles(c.precioNuevo)}`
            : `${soles(c.precioAntes)} → ${soles(c.precioNuevo)}`}
          {c.porcentaje !== null && (
            <span className="text-[#4B5D70]">
              {" "}
              ({c.porcentaje > 0 ? "+" : ""}
              {c.porcentaje.toFixed(1)}%)
            </span>
          )}
        </p>
      )}
      {c.porPie && c.precioNuevo !== null && (
        <p className="text-[14px] leading-normal font-semibold text-guirose-marino tabular-nums">
          Se vende por pie: {soles(c.porPie.precio)} x {c.porPie.pies} pies
        </p>
      )}
      {c.especial && (
        <p className="text-[14px] leading-normal font-semibold text-guirose-marino tabular-nums">
          Precio especial
          {c.especial.normal !== null && c.especial.descuento !== null && (
            <span className="font-normal text-[#4B5D70]">
              {" "}
              (normal {soles(c.especial.normal)},{" "}
              {c.especial.descuento.toFixed(1)}% menos)
            </span>
          )}
        </p>
      )}
      {c.stockNuevo !== null && (
        <p className="text-[14px] leading-normal tabular-nums">
          Stock: {textoStock(c.stockAntes)} → {c.stockNuevo}
        </p>
      )}
      {c.alerta && (
        <p className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#A3360B]">
          <WarningIcon aria-hidden="true" weight="bold" className="h-4 w-4" />
          {c.alerta}
        </p>
      )}
    </li>
  );
}