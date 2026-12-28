import { useCallback, useEffect, useState } from "react";
import { mensajeDe } from "./acceso";
import {
  cargarMedidas,
  guardarMedidas,
  pedirPdf,
  sonIguales,
  type Cambios,
  type Medidas,
  type Valor,
} from "./medidas";

const ESPERA_MS = 250; // para no pedir el total con cada toque

type Previa = {
  clave: string;
  total: number | null;
  error: string | null;
};

// Las medidas de una cotización y lo que el asesor va eligiendo antes de guardar
export function useMedidas(id: string) {
  const [medidas, setMedidas] = useState<Medidas | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cambios, setCambios] = useState<Cambios>({});
  const [previa, setPrevia] = useState<Previa | null>(null);
  const clave = JSON.stringify(cambios);

  const recargar = useCallback(async () => {
    try {
      const nuevas = await cargarMedidas(id);
      setMedidas(nuevas);
      setError(null);
    } catch (e) {
      setError(mensajeDe(e));
    }
  }, [id]);

  useEffect(() => {
    let vigente = true;
    cargarMedidas(id)
      .then((nuevas) => vigente && setMedidas(nuevas))
      .catch((e) => vigente && setError(mensajeDe(e)));
    return () => {
      vigente = false;
    };
  }, [id]);

  // el total con lo elegido lo calcula la base, igual que el PDF
  useEffect(() => {
    if (clave === "{}") return;
    let vigente = true;
    const reloj = setTimeout(() => {
      pedirPdf(id, JSON.parse(clave) as Cambios)
        .then(
          (d) => vigente && setPrevia({ clave, total: d.total, error: null }),
        )
        .catch(
          (e) =>
            vigente && setPrevia({ clave, total: null, error: mensajeDe(e) }),
        );
    }, ESPERA_MS);
    return () => {
      vigente = false;
      clearTimeout(reloj);
    };
  }, [id, clave]);

  // si vuelve a lo que ya estaba guardado, deja de ser un cambio
  const poner = useCallback(
    (grupo: string, valor: Valor) => {
      const guardado = medidas?.grupos.find((g) => g.grupo === grupo)?.valor;
      setCambios((antes) => {
        const otros = Object.fromEntries(
          Object.entries(antes).filter(([g]) => g !== grupo),
        );
        return guardado !== undefined && sonIguales(guardado, valor)
          ? otros
          : { ...otros, [grupo]: valor };
      });
    },
    [medidas],
  );

  const descartar = useCallback(() => setCambios({}), []);

  const guardar = useCallback(async () => {
    if (!medidas) return;
    await guardarMedidas(id, cambios, medidas.version);
    setCambios({});
    await recargar();
  }, [id, cambios, medidas, recargar]);

  return {
    medidas,
    error,
    cambios,
    hayCambios: clave !== "{}",
    // vacío mientras se calcula
    previa: previa?.clave === clave ? previa : null,
    poner,
    descartar,
    guardar,
    recargar,
  };
}

export type UsoMedidas = ReturnType<typeof useMedidas>;