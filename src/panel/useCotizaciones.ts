import { useCallback, useEffect, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarCotizaciones, type FilaCotizacion } from "./cotizaciones";

// Los tres momentos de la pantalla: cargando, con error o lista para mostrar
export type CargaCotizaciones =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; filas: FilaCotizacion[] };

export function useCotizaciones() {
  const [carga, setCarga] = useState<CargaCotizaciones>({ paso: "cargando" });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    // Si la persona cambia de pantalla antes de que llegue la respuesta, se ignora
    let vigente = true;
    cargarCotizaciones()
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

  return { carga, recargar };
}