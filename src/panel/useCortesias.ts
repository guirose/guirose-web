import { useCallback, useEffect, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarCortesias, type Cortesias } from "./cortesias";

export type CargaCortesias =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; cortesias: Cortesias };

export function useCortesias(cotizacionId: string) {
  const [carga, setCarga] = useState<CargaCortesias>({ paso: "cargando" });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    cargarCortesias(cotizacionId)
      .then((cortesias) => vigente && setCarga({ paso: "listo", cortesias }))
      .catch(
        (e) => vigente && setCarga({ paso: "error", mensaje: mensajeDe(e) }),
      );
    return () => {
      vigente = false;
    };
  }, [cotizacionId, intento]);

  const recargar = useCallback(() => {
    setCarga({ paso: "cargando" });
    setIntento((n) => n + 1);
  }, []);

  const refrescar = useCallback(async () => {
    try {
      const cortesias = await cargarCortesias(cotizacionId);
      setCarga({ paso: "listo", cortesias });
    } catch {
      /* se queda lo que ya estaba en pantalla */
    }
  }, [cotizacionId]);

  return { carga, recargar, refrescar };
}