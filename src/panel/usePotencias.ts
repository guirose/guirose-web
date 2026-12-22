import { useEffect, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarPotencias, type FilaPotencia } from "./potencias";

export type CargaPotencias =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; filas: FilaPotencia[] };

export function usePotencias() {
  const [carga, setCarga] = useState<CargaPotencias>({ paso: "cargando" });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    cargarPotencias()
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
  };
}