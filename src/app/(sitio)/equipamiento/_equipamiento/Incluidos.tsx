import { CaretDownIcon, CheckCircleIcon } from "@phosphor-icons/react/ssr";
import type { ItemEquipamiento } from "@/contenido/equipamiento";
import { describirItem, detalleIncluido } from "@/contenido/accesorios";
import FotoAccesorio from "./FotoAccesorio";

// Un accesorio fijo del modelo. Solo lo incluido lleva el check verde
function Fila({
  item,
  necesario,
}: {
  item: ItemEquipamiento;
  necesario: boolean;
}) {
  const datos = describirItem(item);
  const { nombre, partes } = detalleIncluido(item);
  const cantidad =
    typeof item.cantidad === "number" && item.cantidad > 1
      ? `×${item.cantidad}`
      : undefined;
  const detalle = [cantidad, ...partes, necesario ? undefined : "Incluido"]
    .filter(Boolean)
    .join(" - ");
  return (
    <li
      className={`flex items-center gap-3 rounded-2xl border border-guirose-espuma-fuerte p-2 pr-3 ${necesario ? "bg-white" : "bg-guirose-espuma/30"}`}
    >
      <FotoAccesorio
        foto={datos.foto}
        className="h-14 w-14 rounded-xl border border-guirose-espuma-fuerte bg-white"
      />
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold leading-snug text-guirose-marino">
          {nombre}
        </p>
        {detalle && <p className="text-sm text-guirose-texto">{detalle}</p>}
      </div>
      {!necesario && (
        <CheckCircleIcon
          aria-hidden="true"
          weight="fill"
          className="h-6 w-6 shrink-0 text-[#1B7F3B]"
        />
      )}
    </li>
  );
}

// Lo que el modelo lleva sin que el cliente elija:
// - incluido: viene con el motor y no se cobra
// - necesario: es obligatorio y se cotiza aparte
// En escritorio la lista se ve completa y en celular está plegada
export default function Incluidos({
  items,
  necesario = false,
}: {
  items: ItemEquipamiento[];
  necesario?: boolean;
}) {
  if (items.length === 0) return null;
  const resto = items.length - 3;
  // pocas tarjetas en 3 columnas, muchas en 4
  const columnas =
    items.length <= 3 ? "lg:grid-cols-3" : "lg:grid-cols-4 xl:grid-cols-3";
  const titulo = necesario
    ? "Necesario para tu motor"
    : "Incluido con tu motor";

  return (
    <div className="mt-4 lg:mt-6">
      <div className="hidden lg:block">
        <h3 className="text-xl font-bold text-guirose-marino">{titulo}</h3>
        {necesario && (
          <p className="mt-1 text-base text-guirose-texto">
            {items.length === 1
              ? "Se cotiza aparte: verás su precio en tu cotización."
              : "Se cotizan aparte: verás sus precios en tu cotización."}
          </p>
        )}
        <ul aria-label={titulo} className={`mt-3.5 grid gap-3 ${columnas}`}>
          {items.map((i) => (
            <Fila key={i.clave} item={i} necesario={necesario} />
          ))}
        </ul>
      </div>

      <details className="group lg:hidden">
        <summary
          className={`flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl border border-guirose-espuma-fuerte px-3 py-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul [&::-webkit-details-marker]:hidden ${necesario ? "bg-white" : "bg-guirose-espuma/30"}`}
        >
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
            {titulo} ({items.length})
            {necesario && (
              <span className="block text-sm font-normal text-guirose-texto">
                {items.length === 1 ? "Se cotiza aparte" : "Se cotizan aparte"}
              </span>
            )}
          </span>
          <CaretDownIcon
            aria-hidden="true"
            className="h-5 w-5 shrink-0 text-guirose-accion transition-transform duration-200 ease-out group-open:rotate-180"
          />
        </summary>
        <ul className="mt-3 grid gap-3">
          {items.map((i) => (
            <Fila key={i.clave} item={i} necesario={necesario} />
          ))}
        </ul>
      </details>
    </div>
  );
}