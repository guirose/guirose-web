import { useEffect, useRef, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarRubro, type DetalleRubro } from "./rubro";

export type CargaRubro =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; detalle: DetalleRubro; version: number };

export function useRubro(id: number) {
  const [carga, setCarga] = useState<CargaRubro>({ paso: "cargando" });
  const [intento, setIntento] = useState(0);
  const version = useRef(0);

  useEffect(() => {
    let vigente = true;
    cargarRubro(id)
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
    // Vuelve a pedir el rubro sin quitarlo de la pantalla
    refrescar: async (): Promise<boolean> => {
      try {
        const detalle = await cargarRubro(id);
        setCarga({ paso: "listo", detalle, version: ++version.current });
        return true;
      } catch {
        return false;
      }
    },
  };
}