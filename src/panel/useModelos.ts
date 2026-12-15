import { useEffect, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarModelos, type FilaModelo } from "./modelos";

// Los tres momentos de la lista: cargando, con error o lista para mostrar
export type Carga =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; filas: FilaModelo[] };

export function useModelos() {
  const [carga, setCarga] = useState<Carga>({ paso: "cargando" });
  // Cada vez que sube este número, el efecto de abajo vuelve a pedir los datos
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    // Si la persona cambia de pantalla antes de que llegue la respuesta, se ignora
    let vigente = true;
    cargarModelos()
      .then((filas) => vigente && setCarga({ paso: "listo", filas }))
      .catch(
        (e) => vigente && setCarga({ paso: "error", mensaje: mensajeDe(e) }),
      );
    return () => {
      vigente = false;
    };
  }, [intento]);

  return {
    carga,
    recargar: () => {
      setCarga({ paso: "cargando" });
      setIntento((n) => n + 1);
    },
    refrescar: async (): Promise<boolean> => {
      try {
        const filas = await cargarModelos();
        setCarga({ paso: "listo", filas });
        return true;
      } catch {
        return false;
      }
    },
  };
}
