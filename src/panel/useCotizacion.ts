import { useCallback, useEffect, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarCotizacion, type Cotizacion } from "./cotizaciones";

export type CargaCotizacion =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; cotizacion: Cotizacion };

export function useCotizacion(id: string) {
  const [carga, setCarga] = useState<CargaCotizacion>({ paso: "cargando" });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    cargarCotizacion(id)
      .then((cotizacion) => vigente && setCarga({ paso: "listo", cotizacion }))
      .catch(
        (e) => vigente && setCarga({ paso: "error", mensaje: mensajeDe(e) }),
      );
    return () => {
      vigente = false;
    };
  }, [id, intento]);

  const recargar = useCallback(() => {
    setCarga({ paso: "cargando" });
    setIntento((n) => n + 1);
  }, []);

  // Vuelve a pedir el detalle sin quitarlo de la pantalla
  const refrescar = useCallback(async () => {
    try {
      const cotizacion = await cargarCotizacion(id);
      setCarga({ paso: "listo", cotizacion });
    } catch {
      /* se queda lo que ya estaba en pantalla */
    }
  }, [id]);

  return { carga, recargar, refrescar };
}