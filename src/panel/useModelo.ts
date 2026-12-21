import { useEffect, useRef, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarDetalle, type DetalleModelo } from "./modelo";

export type CargaModelo =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; detalle: DetalleModelo; version: number };

export function useModelo(id: number | null) {
  const [carga, setCarga] = useState<CargaModelo>({ paso: "cargando" });
  const [intento, setIntento] = useState(0);
  const version = useRef(0);

  useEffect(() => {
    if (id === null) return;
    let vigente = true;
    cargarDetalle(id)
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
      if (id === null) return false;
      try {
        const detalle = await cargarDetalle(id);
        setCarga({ paso: "listo", detalle, version: ++version.current });
        return true;
      } catch {
        return false;
      }
    },
  };
}