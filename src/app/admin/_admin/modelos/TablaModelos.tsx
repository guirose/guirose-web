import type { FilaModelo } from "@/panel/modelos";
import { CodigoErp, EtiquetaEstado, FechaCambio, ParaLaWeb } from "./piezas";

const CABECERAS = [
  "Modelo",
  "Arranque - Cola - Mando - Elevación",
  "Código ERP",
  "Estado",
  "Disponibilidad",
  "Para la web",
  "Cambio",
];

export default function TablaModelos({ filas }: { filas: FilaModelo[] }) {
  return (
    <div className="overflow-x-auto rounded-[14px] border border-guirose-espuma-fuerte bg-white">
      <table className="w-full min-w-[1000px] border-collapse text-left">
        <thead>
          <tr className="bg-[#F4F8FC]">
            {CABECERAS.map((texto) => (
              <th
                key={texto}
                scope="col"
                className="border-b border-guirose-espuma-fuerte px-3.5 py-3 text-[13px] font-semibold text-[#3D4F63]"
              >
                {texto}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr
              key={f.id}
              className="border-b border-[#EDF3F9] last:border-b-0 hover:bg-[#F8FBFE]"
            >
              <th scope="row" className="px-3.5 py-3 text-left font-normal">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-bold">{f.codigo}</span>
                  <span className="text-[13px] text-[#4B5D70]">
                    {f.hp} HP - {f.linea}
                  </span>
                </div>
              </th>
              <td className="px-3.5 py-3 text-[14px]">{f.configuracion}</td>
              <td className="px-3.5 py-3 text-[14px]">
                <CodigoErp valor={f.erpId} />
              </td>
              <td className="px-3.5 py-3">
                <EtiquetaEstado estado={f.estado} />
              </td>
              <td className="px-3.5 py-3 text-[14px]">{f.disponibilidad}</td>
              <td className="px-3.5 py-3">
                <ParaLaWeb fila={f} />
              </td>
              <td className="px-3.5 py-3">
                <FechaCambio iso={f.actualizadoEn} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}