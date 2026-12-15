import type { FilaModelo } from "@/panel/modelos";
import { CodigoErp, EtiquetaEstado, FechaCambio, ParaLaWeb } from "./piezas";

// Una tarjeta por modelo, para celular y pantallas medianas
export default function TarjetasModelos({ filas }: { filas: FilaModelo[] }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {filas.map((f) => (
        <li key={f.id}>
          <article className="flex h-full flex-col gap-2.5 rounded-[14px] border border-guirose-espuma-fuerte bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <h3 className="text-[18px] leading-tight font-bold">
                  {f.codigo}
                </h3>
                <span className="text-[13px] text-[#4B5D70]">
                  {f.hp} HP - {f.linea}
                </span>
              </div>
              <EtiquetaEstado estado={f.estado} />
            </div>

            <p className="text-[14px] leading-snug text-guirose-texto">
              {f.configuracion}
            </p>

            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[14px]">
              <dt className="text-[#4B5D70]">Código ERP</dt>
              <dd>
                <CodigoErp valor={f.erpId} />
              </dd>
              <dt className="text-[#4B5D70]">Disponibilidad</dt>
              <dd>{f.disponibilidad}</dd>
            </dl>

            <div className="mt-auto flex flex-col gap-1 border-t border-[#EDF3F9] pt-2.5">
              <ParaLaWeb fila={f} />
              <div className="flex items-center gap-1.5 pt-1 text-[13px] text-[#4B5D70]">
                Cambio: <FechaCambio iso={f.actualizadoEn} />
              </div>
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}
