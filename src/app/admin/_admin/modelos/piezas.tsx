import { CheckIcon } from "@phosphor-icons/react/ssr";
import {
  fechaCorta,
  nombresDeFaltas,
  unir,
  type EstadoModelo,
  type FilaModelo,
} from "@/panel/modelos";

const ESTILO_ESTADO: Record<EstadoModelo, { texto: string; clases: string }> = {
  web: { texto: "En la web", clases: "bg-[#E3F3EA] text-[#0F6B40]" },
  borrador: { texto: "Borrador", clases: "bg-[#EEF2F6] text-[#3D4F63]" },
  archivado: { texto: "Archivado", clases: "bg-[#F1ECE4] text-[#5C4A2E]" },
};

export function EtiquetaEstado({ estado }: { estado: EstadoModelo }) {
  const { texto, clases } = ESTILO_ESTADO[estado];
  return (
    <span
      className={`inline-flex h-[26px] items-center rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap ${clases}`}
    >
      {texto}
    </span>
  );
}

export function CodigoErp({ valor }: { valor: string | null }) {
  return valor ? (
    <span className="tabular-nums">{valor}</span>
  ) : (
    <span className="font-semibold text-[#A3360B]">Sin código</span>
  );
}

// La columna "Para la web": qué le falta al modelo, o que ya está completo
export function ParaLaWeb({ fila }: { fila: FilaModelo }) {
  const faltas = nombresDeFaltas(fila);
  const usoSoloApagado =
    fila.motivos.includes("uso") && fila.usosApagados.length > 0;
  return (
    <div className="flex flex-col gap-1">
      {faltas.length > 0 ? (
        <span className="text-[14px] leading-snug font-semibold text-[#A3360B]">
          Falta: {faltas.join(", ")}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#0F6B40]">
          <CheckIcon aria-hidden="true" weight="bold" className="h-4 w-4" />
          {fila.estado === "borrador" ? "Listo para mostrar" : "Completo"}
        </span>
      )}
      {usoSoloApagado && (
        <span className="text-[13px] leading-snug text-[#4B5D70]">
          Solo recomendado en rubros apagados ({unir(fila.usosApagados, "y")})
        </span>
      )}
      {fila.pesoPorConfirmar && (
        <span className="text-[13px] text-[#7A4F00]">Peso por confirmar</span>
      )}
    </div>
  );
}

export function FechaCambio({ iso }: { iso: string }) {
  return <span className="text-[13px] text-[#4B5D70]">{fechaCorta(iso)}</span>;
}

export function Casilla({
  marcada,
  alCambiar,
  etiqueta,
}: {
  marcada: boolean;
  alCambiar: (marcada: boolean) => void;
  etiqueta: string;
}) {
  return (
    <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        checked={marcada}
        onChange={(e) => alCambiar(e.target.checked)}
        aria-label={etiqueta}
        className="h-5 w-5 cursor-pointer accent-guirose-accion focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
      />
    </label>
  );
}