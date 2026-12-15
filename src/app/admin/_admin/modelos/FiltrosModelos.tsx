import type { Falta, Pestana } from "@/panel/modelos";

type Props = {
  busqueda: string;
  alBuscar: (texto: string) => void;
  pestana: Pestana;
  alElegirPestana: (p: Pestana) => void;
  cuentaPestanas: Record<Pestana, number>;
  falta: Falta | null;
  alElegirFalta: (f: Falta | null) => void;
  cuentaFaltas: Record<Falta, number>;
};

const PESTANAS: { clave: Pestana; texto: string }[] = [
  { clave: "todos", texto: "Todos" },
  { clave: "web", texto: "En la web" },
  { clave: "borrador", texto: "Borrador" },
  { clave: "faltantes", texto: "Con faltantes" },
  { clave: "archivados", texto: "Archivados" },
];

const FALTAS: { clave: Falta; texto: string }[] = [
  { clave: "listos", texto: "Listos para mostrar" },
  { clave: "erp", texto: "Sin código ERP" },
  { clave: "equipamiento", texto: "Sin equipamiento" },
  { clave: "uso", texto: "Sin uso recomendado" },
];

const FILA_CHIPS =
  "-mx-5 flex items-center gap-2 overflow-x-auto px-5 pb-0.5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0";

function Chip({
  activo,
  alPulsar,
  texto,
  cantidad,
}: {
  activo: boolean;
  alPulsar: () => void;
  texto: string;
  cantidad: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={alPulsar}
      className={`inline-flex h-11 shrink-0 touch-manipulation select-none items-center gap-1.5 rounded-full border px-4 text-[14px] font-semibold whitespace-nowrap transition-colors duration-150 ease-out active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul md:h-10 ${
        activo
          ? "border-guirose-accion bg-guirose-accion text-white"
          : "border-guirose-espuma-fuerte bg-white text-guirose-marino hover:bg-guirose-espuma"
      }`}
    >
      {texto}
      <span className="font-medium opacity-85">{cantidad}</span>
    </button>
  );
}

export default function FiltrosModelos(p: Props) {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <label htmlFor="buscar-modelo" className="sr-only">
          Buscar modelo
        </label>
        <input
          id="buscar-modelo"
          type="search"
          value={p.busqueda}
          onChange={(e) => p.alBuscar(e.target.value)}
          placeholder="Buscar por código o código ERP"
          autoComplete="off"
          className="h-12 w-full max-w-sm rounded-[10px] border-[1.5px] border-[#B9D3EE] bg-white px-3.5 text-base text-guirose-marino outline-none transition-colors duration-150 placeholder:text-[#6B8299] focus:border-guirose-accion focus:ring-3 focus:ring-guirose-azul/25"
        />
      </div>

      <div role="group" aria-label="Filtrar por estado" className={FILA_CHIPS}>
        {PESTANAS.map(({ clave, texto }) => (
          <Chip
            key={clave}
            texto={texto}
            cantidad={p.cuentaPestanas[clave]}
            activo={p.pestana === clave}
            alPulsar={() => p.alElegirPestana(clave)}
          />
        ))}
      </div>

      <div
        role="group"
        aria-label="Filtrar por lo que falta"
        className={FILA_CHIPS}
      >
        <span className="shrink-0 text-[14px] font-semibold text-[#3D4F63]">
          Lo que falta:
        </span>
        {FALTAS.map(({ clave, texto }) => (
          <Chip
            key={clave}
            texto={texto}
            cantidad={p.cuentaFaltas[clave]}
            activo={p.falta === clave}
            // Volver a tocar el mismo botón quita el filtro
            alPulsar={() => p.alElegirFalta(p.falta === clave ? null : clave)}
          />
        ))}
      </div>
    </div>
  );
}