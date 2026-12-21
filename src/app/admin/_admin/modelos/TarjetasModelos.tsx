import Link from "next/link";
import type { FilaModelo } from "@/panel/modelos";
import {
  Casilla,
  CodigoErp,
  EtiquetaEstado,
  FechaCambio,
  ParaLaWeb,
} from "./piezas";

type Props = {
  filas: FilaModelo[];
  seleccion: Set<number>;
  alAlternar: (id: number, marcada: boolean) => void;
};

// Una tarjeta por modelo, para celular y pantallas medianas
export default function TarjetasModelos({
  filas,
  seleccion,
  alAlternar,
}: Props) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {filas.map((f) => {
        const elegida = seleccion.has(f.id);
        return (
          <li key={f.id}>
            <article
              className={`flex h-full flex-col gap-2.5 rounded-[14px] border p-4 ${
                elegida
                  ? "border-guirose-accion bg-guirose-espuma"
                  : "border-guirose-espuma-fuerte bg-white"
              }`}
            >
              <div className="flex items-start gap-1">
                <div className="-mt-2 -ml-2">
                  <Casilla
                    marcada={elegida}
                    alCambiar={(m) => alAlternar(f.id, m)}
                    etiqueta={`Elegir ${f.codigo} (${f.tipo.replace("-", " ")})`}
                  />
                </div>
                <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-[18px] leading-tight font-bold">
                      <Link
                        href={`/admin/modelo?id=${f.id}`}
                        className="inline-flex min-h-11 items-center text-guirose-accion hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
                      >
                        {f.codigo}
                      </Link>
                    </h3>
                    <span className="text-[13px] text-[#4B5D70]">
                      {f.hp} HP - {f.linea}
                    </span>
                  </div>
                  <EtiquetaEstado estado={f.estado} />
                </div>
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
        );
      })}
    </ul>
  );
}