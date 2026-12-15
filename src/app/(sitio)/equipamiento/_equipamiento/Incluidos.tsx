import { CaretDownIcon, CheckCircleIcon } from "@phosphor-icons/react/ssr";
import type { ItemEquipamiento } from "@/contenido/equipamiento";
import { describirItem, detalleIncluido } from "@/contenido/accesorios";
import FotoAccesorio from "./FotoAccesorio";

// Un accesorio que ya viene con el motor: foto, nombre y marca de incluido
function Fila({ item }: { item: ItemEquipamiento }) {
  const datos = describirItem(item);
  const { nombre, partes } = detalleIncluido(item);
  const cantidad =
    typeof item.cantidad === "number" && item.cantidad > 1
      ? `×${item.cantidad}`
      : undefined;
  const detalle = [cantidad, ...partes, "Incluido"].filter(Boolean).join(" - ");
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-guirose-espuma-fuerte bg-guirose-espuma/30 p-2 pr-3">
      <FotoAccesorio
        foto={datos.foto}
        className="h-14 w-14 rounded-xl border border-guirose-espuma-fuerte bg-white"
      />
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold leading-snug text-guirose-marino">
          {nombre}
        </p>
        <p className="text-sm text-guirose-texto">{detalle}</p>
      </div>
      <CheckCircleIcon
        aria-hidden="true"
        weight="fill"
        className="h-6 w-6 shrink-0 text-[#1B7F3B]"
      />
    </li>
  );
}

// En escritorio la lista se ve completa y en celular está plegada
export default function Incluidos({ 
  items,
  tresColumnas = false,
}: { 
  items: ItemEquipamiento[];
  tresColumnas?: boolean;
}) {
  if (items.length === 0) return null;
  const resto = items.length - 3;
  // pocas tarjetas en 3 columnas, muchas en 4
  const columnas = tresColumnas || items.length <= 3 ? "lg:grid-cols-3" : "lg:grid-cols-4 xl:grid-cols-3";

  return (
    <div className="mt-5">
      <ul
        aria-label="Incluido con tu motor"
        className={`hidden gap-3 lg:grid ${columnas}`}
      >
        {items.map((i) => (
          <Fila key={i.clave} item={i} />
        ))}
      </ul>

      <details className="group lg:hidden">
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl border border-guirose-espuma-fuerte bg-guirose-espuma/30 px-3 py-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul [&::-webkit-details-marker]:hidden">
          <span className="flex pl-2" aria-hidden="true">
            {items.slice(0, 3).map((i) => (
              <FotoAccesorio
                key={i.clave}
                foto={describirItem(i).foto}
                ampliable={false}
                className="-ml-2 h-10 w-10 rounded-[10px] border-2 border-white bg-white ring-1 ring-guirose-espuma-fuerte"
              />
            ))}
            {resto > 0 && (
              <span className="-ml-2 flex h-10 w-10 items-center justify-center rounded-[10px] border-2 border-white bg-guirose-espuma text-sm font-bold text-guirose-accion ring-1 ring-guirose-espuma-fuerte">
                +{resto}
              </span>
            )}
          </span>
          <span className="min-w-0 flex-1 text-base font-semibold leading-snug text-guirose-marino">
            Incluido con tu motor ({items.length})
          </span>
          <CaretDownIcon
            aria-hidden="true"
            className="h-5 w-5 shrink-0 text-guirose-accion transition-transform duration-200 ease-out group-open:rotate-180"
          />
        </summary>
        <ul className="mt-3 grid gap-3">
          {items.map((i) => (
            <Fila key={i.clave} item={i} />
          ))}
        </ul>
      </details>
    </div>
  );
}