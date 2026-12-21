import { useEffect, useState } from "react";
import { mensajeDe } from "./acceso";
import {
  cargarAccesorios,
  type Familia,
  type FilaAccesorio,
} from "./accesorios";

// Los tres momentos de la lista: cargando, con error o lista para mostrar
export type CargaAccesorios =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; filas: FilaAccesorio[]; familias: Familia[] };

export function useAccesorios() {
  const [carga, setCarga] = useState<CargaAccesorios>({ paso: "cargando" });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    cargarAccesorios()
      .then((r) => vigente && setCarga({ paso: "listo", ...r }))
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
  };
}