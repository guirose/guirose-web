import { useEffect, useRef, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarPotencia, type FilaPotencia } from "./potencias";

export type CargaPotencia =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  // fila null = potencia nueva
  | { paso: "listo"; fila: FilaPotencia | null; version: number };

export function usePotencia(id: number | null) {
  const [carga, setCarga] = useState<CargaPotencia>({ paso: "cargando" });
  const [intento, setIntento] = useState(0);
  const version = useRef(0);

  useEffect(() => {
    let vigente = true;
    cargarPotencia(id)
      .then(
        (fila) =>
          vigente &&
          setCarga({ paso: "listo", fila, version: ++version.current }),
      )
      .catch(
        (e) => vigente && setCarga({ paso: "error", mensaje: mensajeDe(e) }),
      );
    return () => {
      vigente = false;
    };
  }, [id, intento]);

  return {
    carga,
    recargar: () => {
      setCarga({ paso: "cargando" });
      setIntento((n) => n + 1);
    },
    refrescar: async (): Promise<boolean> => {
      try {
        const fila = await cargarPotencia(id);
        setCarga({ paso: "listo", fila, version: ++version.current });
        return true;
      } catch {
        return false;
      }
    },
  };
}