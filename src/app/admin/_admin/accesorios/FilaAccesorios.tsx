import Link from "next/link";
import { nombreFamilia, type FilaAccesorio } from "@/panel/accesorios";
import { CodigoErp } from "../modelos/piezas";
import { BOTON_FILA } from "../precios/clases";

export function EtiquetaActivo({ activo }: { activo: boolean }) {
  return (
    <span
      className={`inline-flex h-[26px] items-center rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap ${
        activo ? "bg-[#E3F3EA] text-[#0F6B40]" : "bg-[#F1ECE4] text-[#5C4A2E]"
      }`}
    >
      {activo ? "Activo" : "Archivado"}
    </span>
  );
}

function EstaEn({ cantidad }: { cantidad: number }) {
  if (cantidad === 0)
    return <span className="text-[14px] text-[#4B5D70]">Sin uso</span>;
  return (
    <span className="text-[14px]">
      {cantidad === 1 ? "1 modelo" : `${cantidad} modelos`}
    </span>
  );
}

function AvisoDuplicado() {
  return (
    <span className="inline-flex w-fit items-center rounded-full bg-[#FFF4DB] px-2.5 py-0.5 text-[12px] font-semibold text-[#5C3B00]">
      Posible duplicado
    </span>
  );
}

const ENLACE_NOMBRE =
  "inline-flex min-h-11 items-center text-[15px] leading-snug font-bold text-guirose-accion hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

// Tabla para pantallas anchas
export function TablaAccesorios({
  titulo,
  filas,
}: {
  titulo: string;
  filas: FilaAccesorio[];
}) {
  return (
    <div className="overflow-x-auto rounded-[14px] border border-guirose-espuma-fuerte bg-white">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Accesorios de {titulo}</caption>
        <thead>
          <tr className="border-b border-guirose-espuma-fuerte bg-guirose-espuma text-[13px] font-semibold text-[#3D4F63]">
            <th scope="col" className="px-3.5 py-2.5">
              Accesorio
            </th>
            <th scope="col" className="px-3.5 py-2.5">
              Familia
            </th>
            <th scope="col" className="px-3.5 py-2.5">
              Código ERP
            </th>
            <th scope="col" className="px-3.5 py-2.5">
              Está en
            </th>
            <th scope="col" className="px-3.5 py-2.5">
              Estado
            </th>
            <th scope="col" className="px-3.5 py-2.5">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr
              key={f.id}
              className="border-b border-guirose-espuma-fuerte last:border-b-0"
            >
              <th scope="row" className="px-3.5 py-2 align-middle font-normal">
                <div className="flex flex-col gap-0.5">
                  <Link
                    href={`/admin/accesorio?id=${f.id}`}
                    className={ENLACE_NOMBRE}
                  >
                    {f.texto}
                  </Link>
                  {f.duplicado && <AvisoDuplicado />}
                </div>
              </th>
              <td className="px-3.5 py-2 text-[14px]">
                {nombreFamilia(f.familia)}
              </td>
              <td className="px-3.5 py-2 text-[14px]">
                <CodigoErp valor={f.erpId} />
              </td>
              <td className="px-3.5 py-2">
                <EstaEn cantidad={f.enModelos} />
              </td>
              <td className="px-3.5 py-2">
                <EtiquetaActivo activo={f.activo} />
              </td>
              <td className="px-3.5 py-2 text-right">
                <Link
                  href={`/admin/accesorio?id=${f.id}`}
                  className={BOTON_FILA}
                  aria-label={`Editar ${f.texto}`}
                >
                  Editar
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Una tarjeta por accesorio, para celular y pantallas medianas
export function TarjetasAccesorios({ filas }: { filas: FilaAccesorio[] }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {filas.map((f) => (
        <li key={f.id}>
          <article className="flex h-full flex-col gap-2.5 rounded-[14px] border border-guirose-espuma-fuerte bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="min-w-0">
                <Link
                  href={`/admin/accesorio?id=${f.id}`}
                  className={ENLACE_NOMBRE}
                >
                  {f.texto}
                </Link>
              </h3>
              <EtiquetaActivo activo={f.activo} />
            </div>
            {f.duplicado && <AvisoDuplicado />}
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[14px]">
              <dt className="text-[#4B5D70]">Familia</dt>
              <dd>{nombreFamilia(f.familia)}</dd>
              <dt className="text-[#4B5D70]">Código ERP</dt>
              <dd>
                <CodigoErp valor={f.erpId} />
              </dd>
              <dt className="text-[#4B5D70]">Está en</dt>
              <dd>
                <EstaEn cantidad={f.enModelos} />
              </dd>
            </dl>
            <div className="mt-auto pt-1">
              <Link
                href={`/admin/accesorio?id=${f.id}`}
                className={`${BOTON_FILA} w-full`}
              >
                Editar
              </Link>
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}