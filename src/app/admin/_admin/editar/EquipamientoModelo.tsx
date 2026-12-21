import {
  agruparPorSistema,
  textoGrupo,
  textoTipo,
  type Categoria,
  type Pieza,
} from "@/panel/equipamiento";
import { BOTON_FILA, BOTON_PRINCIPAL } from "../precios/clases";

const COLOR_TIPO: Record<Categoria, string> = {
  incluido: "bg-[#E3F5EA] text-[#0F6B40]",
  obligatorio: "bg-[#EAF4FB] text-[#0B4F9C]",
  medida: "bg-[#F1ECFB] text-[#4E2E8C]",
  opcional: "bg-[#FFF4DB] text-[#7A4F00]",
};

const BOTON_QUITAR =
  "inline-flex min-h-11 touch-manipulation select-none items-center justify-center rounded-[10px] border border-[#B9D3EE] bg-white px-3.5 text-[14px] font-semibold whitespace-nowrap text-[#A3360B] transition duration-150 ease-out hover:bg-[#FDF1EC] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

type Props = {
  piezas: Pieza[];
  bloqueado: boolean; // hay cambios sin guardar o algo se está guardando
  motivoBloqueo: string | null;
  alAgregar: () => void;
  alCambiar: (pieza: Pieza) => void;
  alQuitar: (pieza: Pieza) => void;
};

// La lista de accesorios de un modelo, agrupada por sistema como la ve el cliente
export default function EquipamientoModelo({
  piezas,
  bloqueado,
  motivoBloqueo,
  alAgregar,
  alCambiar,
  alQuitar,
}: Props) {
  const grupos = agruparPorSistema(piezas);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[15px] leading-normal">
          {piezas.length === 0
            ? "Todavía no tiene accesorios."
            : piezas.length === 1
              ? "Tiene 1 accesorio."
              : `Tiene ${piezas.length} accesorios.`}
        </p>
        <button
          type="button"
          disabled={bloqueado}
          onClick={alAgregar}
          className={BOTON_PRINCIPAL}
        >
          Agregar accesorio
        </button>
      </div>

      {bloqueado && motivoBloqueo && (
        <p
          role="status"
          className="rounded-lg bg-[#FFF4DB] px-3 py-2.5 text-[14px] leading-snug text-[#5C3B00]"
        >
          {motivoBloqueo}
        </p>
      )}

      {grupos.map((g) => (
        <section key={g.clave} className="flex flex-col gap-2">
          <h3 className="text-[15px] font-bold">
            {g.titulo}{" "}
            <span className="font-medium text-[#4B5D70]">
              ({g.piezas.length})
            </span>
          </h3>
          <ul className="flex flex-col divide-y divide-[#EDF3F9] rounded-xl border border-guirose-espuma-fuerte">
            {g.piezas.map((p) => (
              <li
                key={p.accesorioId}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15px] font-semibold">{p.nombre}</span>
                  {p.detalle && (
                    <span className="text-[13px] text-[#4B5D70]">
                      {p.detalle}
                    </span>
                  )}
                  <span className="text-[13px] text-[#4B5D70]">
                    {p.erpId ? `Código ERP: ${p.erpId}` : "Sin código ERP"}
                    {!p.activo && " - desactivado en el catálogo"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="flex flex-col items-start gap-1">
                    <span
                      className={`inline-flex h-[26px] items-center rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap ${COLOR_TIPO[p.categoria]}`}
                    >
                      {textoTipo(p.categoria)}
                    </span>
                    {p.grupo && (
                      <span className="text-[12px] text-[#4B5D70]">
                        {p.categoria === "opcional"
                          ? `Si lo agrega, elige una opción de ${textoGrupo(p.grupo)}`
                          : `Grupo: ${textoGrupo(p.grupo)}`}
                      </span>
                    )}
                  </div>
                  <span className="min-w-16 text-[14px] tabular-nums">
                    {p.cantidad === null
                      ? "Elige el cliente"
                      : `Cant. ${p.cantidad}`}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={bloqueado}
                      onClick={() => alCambiar(p)}
                      aria-label={`Cambiar ${p.nombre}`}
                      className={BOTON_FILA}
                    >
                      Cambiar
                    </button>
                    <button
                      type="button"
                      disabled={bloqueado}
                      onClick={() => alQuitar(p)}
                      aria-label={`Quitar ${p.nombre}`}
                      className={BOTON_QUITAR}
                    >
                      Quitar
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}