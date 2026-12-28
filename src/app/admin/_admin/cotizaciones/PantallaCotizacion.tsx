"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { mensajeDe } from "@/panel/acceso";
import {
  cambiarEstado,
  mostrarDocumento,
  TEXTO_DOCUMENTO,
  TEXTO_SECCION,
  textoMotor,
  type Cotizacion,
  type LineaPrecio,
} from "@/panel/cotizaciones";
import { soles } from "@/panel/precios";
import { fechaHoraLima } from "@/panel/publicacion";
import { useCotizacion } from "@/panel/useCotizacion";
import {
  BOTON_FILA,
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
} from "../precios/clases";
import { useMedidas, type UsoMedidas } from "@/panel/useMedidas";
import BotonPdf from "./BotonPdf";
import CortesiasBloque from "./CortesiasBloque";
import { Etiqueta, EtiquetaEstado, EtiquetaKommo } from "./etiquetas";
import MedidasBloque from "./MedidasBloque";

const ORDEN_SECCION = [
  "motor",
  "propulsion",
  "control",
  "electrico",
  "alimentacion",
  "otros",
  "incluido",
];

export default function PantallaCotizacion({ id }: { id: string }) {
  const { carga, recargar, refrescar } = useCotizacion(id);

  if (carga.paso === "cargando")
    return (
      <p role="status" className="text-guirose-texto">
        Cargando la cotización…
      </p>
    );

  if (carga.paso === "error")
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-4">
        <h1 className="text-3xl leading-tight font-bold">Cotización</h1>
        <p className="font-semibold text-[#B3261E]">{carga.mensaje}</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
            Reintentar
          </button>
          <Link href="/admin/cotizaciones" className={BOTON_SECUNDARIO}>
            Volver a cotizaciones
          </Link>
        </div>
      </div>
    );

  return <Detalle c={carga.cotizacion} refrescar={refrescar} />;
}

function Detalle({
  c,
  refrescar,
}: {
  c: Cotizacion;
  refrescar: () => Promise<void>;
}) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const atendida = c.estado === "cerrada";
  const medidas = useMedidas(c.id);

  async function cambiar() {
    setGuardando(true);
    setError(null);
    try {
      await cambiarEstado(c.id, atendida ? "nueva" : "cerrada");
      await refrescar();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/cotizaciones" className={BOTON_SECUNDARIO}>
          Volver a cotizaciones
        </Link>
        <div className="flex flex-wrap gap-3">
          <BotonPdf
            c={c}
            cambios={medidas.cambios}
            confirmadas={fueronConfirmadas(medidas)}
          />
          <button
            type="button"
            onClick={cambiar}
            disabled={guardando}
            className={atendida ? BOTON_SECUNDARIO : BOTON_PRINCIPAL}
          >
            {guardando
              ? "Guardando…"
              : atendida
                ? "Volver a nueva"
                : "Marcar como atendida"}
          </button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-[#F1B5B5] bg-[#FDECEC] px-4 py-3 text-[14px] font-medium text-[#7A1A12]"
        >
          {error}
        </p>
      )}

      <header className="flex flex-col gap-2 rounded-2xl border border-guirose-espuma-fuerte bg-white px-6 py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl leading-tight font-bold tabular-nums">
            Cotización {c.codigo}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <EtiquetaEstado estado={c.estado} />
            <EtiquetaKommo estado={c.kommo.estado} />
          </div>
        </div>
        <p className="text-[14px] leading-normal text-[#3D4F63]">
          Recibida el {fechaHoraLima(c.creadaEn)}.
          {atendida && c.atendidaEn
            ? ` Atendida${c.atendidaPor ? ` por ${c.atendidaPor}` : ""} el ${fechaHoraLima(c.atendidaEn)}.`
            : ""}
        </p>
      </header>

      <MedidasBloque c={c} m={medidas} alGuardar={refrescar} />

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-6">
          <ClienteBloque c={c} />
          {c.empresa && <EmpresaBloque e={c.empresa} />}
          <KommoBloque c={c} />
        </div>
        <div className="flex flex-col gap-6">
          <MotorBloque c={c} confirmadas={fueronConfirmadas(medidas)} />
          <PreciosBloque c={c} />
          <CortesiasBloque
            key={`${c.precios?.total}-${c.precios?.parcial}`}
            cotizacionId={c.id}
          />
        </div>
      </div>
    </div>
  );
}

const fueronConfirmadas = (m: UsoMedidas) =>
  m.medidas?.grupos.some((g) => g.cambio !== null) ?? false;

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-guirose-espuma-fuerte bg-white px-6 py-5">
      <h2 className="text-lg font-bold">{titulo}</h2>
      {children}
    </section>
  );
}

function Filas({ filas }: { filas: [string, ReactNode][] }) {
  return (
    <dl className="overflow-hidden rounded-xl border border-guirose-espuma-fuerte text-[14px] leading-snug">
      {filas.map(([nombre, valor]) => (
        <div
          key={nombre}
          className="grid grid-cols-[8.5rem_1fr] items-center gap-3 border-b border-[#EEF3F8] px-3 py-2.5 last:border-b-0 sm:grid-cols-[10rem_1fr]"
        >
          <dt className="font-semibold">{nombre}</dt>
          <dd className="min-w-0 break-words">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function ClienteBloque({ c }: { c: Cotizacion }) {
  return (
    <Bloque titulo="Cliente">
      <Filas
        filas={[
          ["Nombre", [c.nombre, c.apellidos].filter(Boolean).join(" ")],
          [
            "Celular",
            <a
              key="wa"
              href={`https://wa.me/51${c.celular}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-guirose-accion tabular-nums hover:underline"
            >
              {c.celular}
              <span className="sr-only"> (se abre en WhatsApp)</span>
            </a>,
          ],
          ["Correo", c.correo ?? "No indicó"],
          [TEXTO_DOCUMENTO[c.tipoDocumento], <Documento key="doc" c={c} />],
          ["Ciudad o puerto", c.ciudad ?? "No indicó"],
          ["Comentario", c.comentario ?? "Sin comentario"],
        ]}
      />
      <p className="text-[13px] leading-normal text-[#4B5D70]">
        Datos personales: úsalos solo para atender esta cotización. Cada vez que
        muestras un documento queda anotado quién lo vio.
      </p>
    </Bloque>
  );
}

// El documento sale tapado; «Mostrar» lo pide completo y la base lo anota
function Documento({ c }: { c: Cotizacion }) {
  const [completo, setCompleto] = useState<string | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function mostrar() {
    setPidiendo(true);
    setError(null);
    try {
      setCompleto(await mostrarDocumento(c.id));
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setPidiendo(false);
    }
  }

  return (
    <span className="flex flex-wrap items-center gap-3">
      <span className="tabular-nums">{completo ?? c.documentoTapado}</span>
      {completo === null ? (
        <button
          type="button"
          onClick={mostrar}
          disabled={pidiendo}
          className={BOTON_FILA}
        >
          {pidiendo ? "Pidiendo…" : "Mostrar"}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setCompleto(null)}
          className={BOTON_FILA}
        >
          Ocultar
        </button>
      )}
      {error && (
        <span
          role="alert"
          className="w-full text-[13px] font-semibold text-[#B3261E]"
        >
          {error}
        </span>
      )}
    </span>
  );
}

function EmpresaBloque({ e }: { e: NonNullable<Cotizacion["empresa"]> }) {
  const lugar = [e.distrito, e.provincia, e.departamento]
    .filter(Boolean)
    .join(", ");
  return (
    <Bloque titulo="A nombre de empresa">
      <Filas
        filas={[
          ["Razón social", e.razonSocial],
          [
            "RUC",
            <span key="r" className="tabular-nums">
              {e.ruc}
            </span>,
          ],
          ["Teléfono", e.telefono ?? "No indicó"],
          [
            "Dirección",
            [e.direccion, lugar].filter(Boolean).join(" - ") || "No indicó",
          ],
        ]}
      />
    </Bloque>
  );
}

function KommoBloque({ c }: { c: Cotizacion }) {
  const k = c.kommo;
  return (
    <Bloque titulo="Kommo">
      <Filas
        filas={[
          ["Estado", <EtiquetaKommo key="e" estado={k.estado} />],
          ["Lead", k.lead ?? "Todavía no tiene"],
          ["Enviada el", k.enviadaEn ? fechaHoraLima(k.enviadaEn) : "-"],
          ["Intentos", String(k.intentos)],
        ]}
      />
      {k.estado === "error" && k.error && (
        <p className="rounded-xl border border-[#F3B9A6] bg-[#FFF7F4] px-4 py-3 text-[14px] leading-normal text-[#7E2A0C]">
          No llegó a Kommo. El motivo: {k.error}
        </p>
      )}
    </Bloque>
  );
}

function MotorBloque({
  c,
  confirmadas,
}: {
  c: Cotizacion;
  confirmadas: boolean;
}) {
  const porConfirmar = c.precios
    ? c.precios.lineas.some((l) =>
        ["a_confirmar", "medida_por_confirmar"].includes(l.estado),
      )
    : c.extConsultar;
  return (
    <Bloque titulo="Motor pedido">
      <Filas
        filas={[
          ["Modelo", c.modelo],
          ["Tiempos", textoMotor(c.tipoMotor)],
          ["Uso", c.uso ?? "No indicó"],
          [
            "Medidas",
            porConfirmar ? (
              <Etiqueta key="m" tono="aviso">
                Por confirmar
              </Etiqueta>
            ) : confirmadas ? (
              "Revisadas por el asesor"
            ) : (
              "Elegidas por el cliente"
            ),
          ],
        ]}
      />
    </Bloque>
  );
}

function PreciosBloque({ c }: { c: Cotizacion }) {
  const p = c.precios;
  if (!p)
    return (
      <Bloque titulo="Equipamiento y precios">
        <p className="text-[14px] leading-normal text-[#3D4F63]">
          Esta cotización no guardó precios (se pidió con los precios apagados o
          antes de que existieran).
        </p>
      </Bloque>
    );

  const grupos = ORDEN_SECCION.map((clave) => ({
    clave,
    lineas: p.lineas.filter((l) => l.seccion === clave),
  })).filter((g) => g.lineas.length > 0);

  return (
    <Bloque titulo="Equipamiento y precios">
      <div className="flex flex-col gap-4">
        {grupos.map((g) => (
          <div key={g.clave} className="flex flex-col gap-1.5">
            <h3 className="text-[15px] font-bold">
              {TEXTO_SECCION[g.clave] ?? g.clave}
            </h3>
            <ul className="overflow-hidden rounded-xl border border-guirose-espuma-fuerte text-[14px] leading-snug">
              {g.lineas.map((l, i) => (
                <li
                  key={`${l.nombre}-${i}`}
                  className={`flex items-start justify-between gap-3 border-b border-[#EEF3F8] px-3 py-2.5 last:border-b-0 ${l.cambiada ? "bg-[#EEF8F2]" : ""}`}
                >
                  <span className="min-w-0">
                    {l.nombre}
                    {l.cantidad > 1 && (
                      <span className="text-[#3D4F63]"> x {l.cantidad}</span>
                    )}
                  </span>
                  <Importe l={l} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="flex items-baseline justify-between gap-3 border-t border-guirose-espuma-fuerte pt-3">
        <span className="font-bold">
          {p.parcial ? "Total parcial con IGV" : "Total con IGV"}
        </span>
        <span className="text-xl font-bold tabular-nums">
          {p.total === null ? "-" : soles(p.total)}
        </span>
      </div>
      <p className="text-[13px] leading-normal text-[#4B5D70]">
        Son los precios que se guardaron con la cotización
        {p.preciosAl ? ` (precios al ${fechaHoraLima(p.preciosAl)})` : ""}; no
        cambian aunque hoy el precio sea otro. Lo que cambia el asesor (en
        verde) usa el precio del día en que lo guarda.
        {p.parcial
          ? ` Es parcial: ${p.pendientes === 1 ? "1 línea queda" : `${p.pendientes} líneas quedan`} como «Precio a confirmar» y no suman al total.`
          : ""}
      </p>
    </Bloque>
  );
}

function Importe({ l }: { l: LineaPrecio }) {
  if (l.estado === "incluido")
    return (
      <span className="shrink-0 text-[13px] text-[#4B5D70]">Incluido</span>
    );
  if (l.importe === null)
    return <Etiqueta tono="aviso">Precio a confirmar</Etiqueta>;
  return (
    <span className="shrink-0 font-semibold tabular-nums">
      {soles(l.importe)}
    </span>
  );
}