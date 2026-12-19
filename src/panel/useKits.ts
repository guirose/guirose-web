import { useCallback, useEffect, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarKits, type FilaKit } from "./kits";

export type CargaKits =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; filas: FilaKit[] };

export function useKits() {
  const [carga, setCarga] = useState<CargaKits>({ paso: "cargando" });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    cargarKits()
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
  const refrescar = useCallback(async () => {
    try {
      setCarga({ paso: "listo", filas: await cargarKits() });
    } catch {
      /* se queda lo que ya estaba en pantalla */
    }
  }, []);

  return { carga, recargar, refrescar };
}