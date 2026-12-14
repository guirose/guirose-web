import type { ReactNode } from "react";
import { CheckIcon } from "@phosphor-icons/react/ssr";
import type { BloqueResumen, ResumenCotizacion } from "@/cotizacion/resolver";
import { plural } from "./estilos";

// texto para celular
export function textoCorto(r: ResumenCotizacion): string {
  const elegidos = [...r.medidas, ...r.extensiones, ...r.opcionales].filter(
    (l) => !l.porConsultar,
  ).length;
  return [
    r.variante.codigo,
    r.sinEquipamiento || elegidos === 0
      ? undefined
      : plural(elegidos, "elegido", "elegidos"),
    r.sinEquipamiento
      ? undefined
      : plural(r.totalIncluidos, "incluido", "incluidos"),
    r.extConsultar ? "extensiones por consultar" : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
}

function valorDeSistema(b: BloqueResumen): string {
  const porConsultar = b.elegidas.filter((l) => l.porConsultar).length;
  const elegidas = b.elegidas.length - porConsultar;
  const partes = [
    elegidas > 0 ? plural(elegidas, "elegido", "elegidos") : undefined,
    porConsultar > 0 ? "por consultar" : undefined,
  ].filter(Boolean);
  return partes.length > 0 ? partes.join(" - ") : "Todo incluido";
}

type Props = {
  resumen: ResumenCotizacion;
  className?: string;
  titulo?: boolean;
  children?: ReactNode;
};

// resumen de la cotizacion
export default function PanelCotizacion({
  resumen,
  className = "",
  titulo = true,
  children,
}: Props) {
  const { motor, variante, medidas, medidasElegidas } = resumen;
  const todasLasMedidas = medidasElegidas === medidas.length;

  const filas: { etiqueta: string; valor: ReactNode }[] = resumen.sinEquipamiento ? [
    { etiqueta: "Motor", valor: `${motor.linea} ${motor.hp} HP` },
    { etiqueta: "Modelo", valor: variante.codigo },
    { etiqueta: "Accesorios", valor: "Los confirma tu asesor" },
  ] : [
    { etiqueta: "Motor", valor: `${motor.linea} ${motor.hp} HP` },
    { etiqueta: "Modelo", valor: variante.codigo },
    {
      etiqueta: "Medidas",
      valor: (
        <span className="inline-flex items-center gap-2">
          {todasLasMedidas && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1B7F3B] text-white">
              <CheckIcon aria-hidden="true" className="h-3 w-3" weight="bold" />
            </span>
          )}
          {medidasElegidas} de {medidas.length}
        </span>
      ),
    },
    ...resumen.sistemas.map((b) => ({
      etiqueta: b.titulo,
      valor: valorDeSistema(b),
    })),
    {
      etiqueta: "Incluido por GUIROSE",
      valor: plural(resumen.totalIncluidos, "ítem", "ítems"),
    },
  ];

  return (
    <aside
      aria-label="Resumen de tu cotización"
      className={`rounded-2xl border border-guirose-espuma-fuerte bg-guirose-espuma p-6 ${className}`}
    >
      {titulo && (
        <h2 className="text-2xl font-bold text-guirose-marino">
          Tu cotización
        </h2>
      )}
      <dl className={titulo ? "mt-3" : ""}>
        {filas.map((fila) => (
          <div
            key={fila.etiqueta}
            className="flex items-center justify-between gap-4 border-b border-guirose-espuma-fuerte py-3 last:border-b-0"
          >
            <dt className="text-base text-guirose-texto">{fila.etiqueta}</dt>
            <dd className="text-right text-base font-bold text-guirose-marino">
              {fila.valor}
            </dd>
          </div>
        ))}
      </dl>
      {children}
    </aside>
  );
}