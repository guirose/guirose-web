import { useCallback, useEffect, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarPrecios, type Carga, type FilaPrecio } from "./precios";

// Los tres momentos de la pantalla: cargando, con error o lista para mostrar
export type CargaPrecios =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; filas: FilaPrecio[]; cargas: Carga[] };

export function usePrecios() {
  const [carga, setCarga] = useState<CargaPrecios>({ paso: "cargando" });
  // Cada vez que sube este número, el efecto de abajo vuelve a pedir los datos
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    // Si la persona cambia de pantalla antes de que llegue la respuesta, se ignora
    let vigente = true;
    cargarPrecios()
      .then((d) => vigente && setCarga({ paso: "listo", ...d }))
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

  // Vuelve a pedir los datos sin quitar la lista de la pantalla
  const refrescar = useCallback(async (): Promise<boolean> => {
    try {
      const d = await cargarPrecios();
      setCarga({ paso: "listo", ...d });
      return true;
    } catch {
      return false;
    }
  }, []);

  return { carga, recargar, refrescar };
}