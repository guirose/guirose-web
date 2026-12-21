import Link from "next/link";
import type { FilaModelo } from "@/panel/modelos";
import {
  Casilla,
  CodigoErp,
  EtiquetaEstado,
  FechaCambio,
  ParaLaWeb,
} from "./piezas";

const CABECERAS = [
  "Modelo",
  "Arranque - Cola - Mando - Elevación",
  "Código ERP",
  "Estado",
  "Disponibilidad",
  "Para la web",
  "Cambio",
];

type Props = {
  titulo: string
  filas: FilaModelo[];
  seleccion: Set<number>;
  alAlternar: (id: number, marcada: boolean) => void;
  alAlternarTodas: (marcada: boolean) => void;
};

export default function TablaModelos({
  titulo,
  filas,
  seleccion,
  alAlternar,
  alAlternarTodas,
}: Props) {
  const todas = filas.length > 0 && filas.every((f) => seleccion.has(f.id));
  return (
    <div className="overflow-x-auto rounded-[14px] border border-guirose-espuma-fuerte bg-white">
      <table className="w-full min-w-[1000px] border-collapse text-left">
        <thead>
          <tr className="bg-[#F4F8FC]">
            <th
              scope="col"
              className="w-14 border-b border-guirose-espuma-fuerte px-1.5 py-1"
            >
              <Casilla
                marcada={todas}
                alCambiar={alAlternarTodas}
                etiqueta={`Elegir todos los modelos de ${titulo}`}
              />
            </th>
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
          {filas.map((f) => {
            const elegida = seleccion.has(f.id);
            return (
              <tr
                key={f.id}
                className={`border-b border-[#EDF3F9] last:border-b-0 ${
                  elegida ? "bg-guirose-espuma" : "hover:bg-[#F8FBFE]"
                }`}
              >
                <td className="px-1.5 py-1">
                  <Casilla
                    marcada={elegida}
                    alCambiar={(m) => alAlternar(f.id, m)}
                    etiqueta={`Elegir ${f.codigo} de ${titulo}`}
                  />
                </td>
                <th scope="row" className="px-3.5 py-3 text-left font-normal">
                  <div className="flex flex-col gap-0.5">
                    <Link
                      href={`/admin/modelo?id=${f.id}`}
                      className="inline-flex min-h-11 items-center text-[15px] font-bold text-guirose-accion hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
                    >
                      {f.codigo}
                    </Link>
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
            );
          })}
        </tbody>
      </table>
    </div>
  );
}