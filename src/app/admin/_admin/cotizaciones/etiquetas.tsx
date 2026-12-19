import type { ReactNode } from "react";
import {
  TEXTO_ESTADO,
  TEXTO_KOMMO,
  type EstadoCotizacion,
  type EstadoKommo,
} from "@/panel/cotizaciones";

type Tono = "ok" | "aviso" | "error" | "gris" | "azul";

const ESTILO: Record<Tono, string> = {
  ok: "bg-[#E3F3EA] text-[#0F6B40]",
  aviso: "bg-[#FFF4DB] text-[#7A4F00]",
  error: "bg-[#FDECE7] text-[#7E2A0C]",
  gris: "bg-[#EEF3F8] text-[#3D4F63]",
  azul: "bg-guirose-espuma text-[#0B4F8A]",
};

export function Etiqueta({
  tono,
  children,
}: {
  tono: Tono;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex h-[26px] items-center rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap ${ESTILO[tono]}`}
    >
      {children}
    </span>
  );
}

export function EtiquetaEstado({ estado }: { estado: EstadoCotizacion }) {
  return (
    <Etiqueta tono={estado === "nueva" ? "azul" : "gris"}>
      {TEXTO_ESTADO[estado]}
    </Etiqueta>
  );
}

export function EtiquetaKommo({ estado }: { estado: EstadoKommo }) {
  const tono: Tono =
    estado === "enviado" ? "ok" : estado === "error" ? "error" : "aviso";
  return <Etiqueta tono={tono}>{TEXTO_KOMMO[estado]}</Etiqueta>;
}