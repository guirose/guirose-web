import { useCallback, useEffect, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarRubros, type FilaRubro } from "./rubros";

export type CargaRubros =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; filas: FilaRubro[] };

export function useRubros() {
  const [carga, setCarga] = useState<CargaRubros>({ paso: "cargando" });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    cargarRubros()
      .then((filas) => vigente && setCarga({ paso: "listo", filas }))
      .catch(
        (e) => vigente && setCarga({ paso: "error", mensaje: mensajeDe(e) }),
      );
    return () => {
      vigente = false;
    };
  }, [intento]);

  const recargar = useCallback(() => {
    setCarga({ paso: "cargando" });
    setIntento((n) => n + 1);
  }, []);

  // Vuelve a pedir la lista sin quitarla de la pantalla
  const refrescar = useCallback(async (): Promise<boolean> => {
    try {
      setCarga({ paso: "listo", filas: await cargarRubros() });
      return true;
    } catch {
      return false;
    }
  }, []);

  return { carga, recargar, refrescar };
}
