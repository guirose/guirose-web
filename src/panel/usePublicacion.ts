import { useCallback, useEffect, useState } from "react";
import { mensajeDe } from "./acceso";
import { cargarResumen, pedirPublicacion, type Resumen } from "./publicacion";

const CADA_MS_PUBLICANDO = 20_000;

export type EstadoWeb =
  | { paso: "cargando" }
  | { paso: "error"; mensaje: string }
  | { paso: "listo"; resumen: Resumen };

export function usePublicacion() {
  const [estado, setEstado] = useState<EstadoWeb>({ paso: "cargando" });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    cargarResumen()
      .then((resumen) => vigente && setEstado({ paso: "listo", resumen }))
      .catch(
        (e) => vigente && setEstado({ paso: "error", mensaje: mensajeDe(e) }),
      );
    return () => {
      vigente = false;
    };
  }, [intento]);

  const situacion = estado.paso === "listo" ? estado.resumen.situacion : null;

  useEffect(() => {
    if (situacion !== "publicando") return;
    const reloj = setInterval(
      () => setIntento((n) => n + 1),
      CADA_MS_PUBLICANDO,
    );
    return () => clearInterval(reloj);
  }, [situacion]);

  useEffect(() => {
    function alVolver() {
      if (document.visibilityState === "visible") setIntento((n) => n + 1);
    }
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, []);

  const recargar = useCallback(() => setIntento((n) => n + 1), []);

  // Pide publicar y vuelve a leer el estado. Si la base lo rechaza, lanza el error para mostrarlo
  const publicar = useCallback(async () => {
    await pedirPublicacion();
    setIntento((n) => n + 1);
  }, []);

  const reintentar = useCallback(() => {
    setEstado({ paso: "cargando" });
    setIntento((n) => n + 1);
  }, []);

  return { estado, recargar, publicar, reintentar };
}