import { useEffect, useMemo, useState } from "react";
import {
  armarEquipamiento,
  equipamientoDe,
  type Equipamiento,
} from "./equipamiento";
import { leerEquipoVivo } from "./equipoVivo";
import type { TipoMotor } from "./motores";

export type EstadoEquipo = "leyendo" | "vivo" | "publicado";

type Lectura = {
  de: string; // de qué modelo es esta lectura
  equipo?: Equipamiento;
  estado: EstadoEquipo;
};

export function useEquipoVivo(
  tipo?: TipoMotor,
  modelo?: string,
): { equipo?: Equipamiento; estado: EstadoEquipo } {
  const de = `${tipo}/${modelo}`;
  const publicado = useMemo(
    () => (tipo && modelo ? equipamientoDe(tipo, modelo) : undefined),
    [tipo, modelo],
  );
  const [lectura, setLectura] = useState<Lectura | null>(null);

  useEffect(() => {
    if (!tipo || !modelo) return;
    let vigente = true;
    let anterior = "";

    async function actualizar(t: TipoMotor, m: string) {
      const leido = await leerEquipoVivo(t, m);
      if (!vigente) return;
      if (!leido) {
        // si antes sí se pudo leer, se queda esa lectura
        setLectura((actual) =>
          actual?.de === de
            ? actual
            : { de, equipo: publicado, estado: "publicado" },
        );
        return;
      }
      // si nada cambió, no se vuelve a dibujar la página
      const texto = JSON.stringify(leido.items);
      if (texto === anterior) return;
      anterior = texto;
      setLectura({
        de,
        equipo: leido.items.length > 0 ? armarEquipamiento(leido) : undefined,
        estado: "vivo",
      });
    }

    const alVolver = () => {
      if (document.visibilityState === "visible") actualizar(tipo, modelo);
    };

    actualizar(tipo, modelo);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vigente = false;
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [tipo, modelo, de, publicado]);

  if (lectura?.de === de) return lectura;
  return { equipo: publicado, estado: "leyendo" };
}