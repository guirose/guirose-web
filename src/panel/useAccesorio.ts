import { useEffect, useRef, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarAccesorio, type DetalleAccesorio } from "./accesorios";

export type CargaAccesorio =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; detalle: DetalleAccesorio; version: number };

export function useAccesorio(id: number | null) {
  const [carga, setCarga] = useState<CargaAccesorio>({ paso: "cargando" });
  const [intento, setIntento] = useState(0);
  const version = useRef(0);

  useEffect(() => {
    let vigente = true;
    cargarAccesorio(id)
      .then(
        (detalle) =>
          vigente &&
          setCarga({ paso: "listo", detalle, version: ++version.current }),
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
        const detalle = await cargarAccesorio(id);
        setCarga({ paso: "listo", detalle, version: ++version.current });
        return true;
      } catch {
        return false;
      }
    },
  };
}