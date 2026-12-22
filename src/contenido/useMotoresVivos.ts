import { useEffect, useRef, useState } from "react";
import type { Motor } from "./motores";
import { fusionar, leerMotoresVivos, precargarFotos } from "./motoresVivos";

export function useMotoresVivos(publicados: Motor[]): Motor[] {
  const [vivos, setVivos] = useState(publicados);
  const mostrados = useRef(publicados);

  useEffect(() => {
    let vigente = true;

    async function actualizar() {
      const antes = mostrados.current;
      if (antes.length === 0) return;
      const filas = await leerMotoresVivos(
        antes[0].tipo,
        antes.map((m) => m.hp),
      );
      const despues = antes.map((m) => {
        const fila = filas.find((f) => f.hp === m.hp && f.tipo === m.tipo);
        return fila ? fusionar(m, fila) : m;
      });
      // Si nada cambió, no se vuelve a dibujar la página
      if (JSON.stringify(despues) === JSON.stringify(antes)) return;
      await precargarFotos(antes, despues);
      if (!vigente) return;
      mostrados.current = despues;
      setVivos(despues);
    }

    const alVolver = () => {
      if (document.visibilityState === "visible") actualizar();
    };

    actualizar();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vigente = false;
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, []);

  return vivos;
}