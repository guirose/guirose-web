"use client";

import { useEffect, useMemo } from "react";
import type {
  GrupoDeMedidas,
  GrupoDeOpciones,
  GrupoMedida,
  ItemEquipamiento,
} from "@/contenido/equipamiento";
import type { TipoMotor } from "@/contenido/motores";
import {
  ajustarSeleccion,
  MAX_CANTIDAD,
  seleccionInicial,
  type Seleccion,
} from "@/cotizacion/seleccion";
import { useCotizacion } from "@/cotizacion/useCotizacion";

export function useSeleccionEquipo(
  tipo: TipoMotor,
  modelo: string,
  grupos: GrupoDeMedidas[],
  opcionales: ItemEquipamiento[],
  elegibles: GrupoDeOpciones[],
  alDia: boolean,
) {
  const { seleccion: guardada, listo, guardar } = useCotizacion();

  const inicial = useMemo(
    () => seleccionInicial(tipo, modelo, grupos, elegibles),
    [tipo, modelo, grupos, elegibles],
  );
  const esDeEsteModelo = guardada?.tipo === tipo && guardada.modelo === modelo;
  const sel = esDeEsteModelo
    ? ajustarSeleccion(guardada, inicial, grupos, opcionales, elegibles)
    : inicial;

  useEffect(() => {
    if (listo && !esDeEsteModelo) guardar(inicial);
  }, [listo, esDeEsteModelo, inicial, guardar]);

  const cambio =
    alDia && esDeEsteModelo && JSON.stringify(sel) !== JSON.stringify(guardada);
  useEffect(() => {
    if (cambio) guardar(sel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cambio]);

  const cambiar = (cambios: Partial<Seleccion>) =>
    guardar({ ...sel, ...cambios });

  const cambiarMedida = (grupo: GrupoMedida, valor: string) =>
    cambiar({ medidas: { ...sel.medidas, [grupo]: valor } });

  const cambiarExtension = (clave: string, cantidad: number) => {
    const copia = { ...sel.extensiones };
    if (cantidad <= 0) delete copia[clave];
    else copia[clave] = Math.min(cantidad, MAX_CANTIDAD);
    cambiar({ extensiones: copia });
  };

  const quitarTodasLasExtensiones = () => cambiar({ extensiones: {} });

  const alternarConsultaExtension = () =>
    cambiar({
      extConsultar: !sel.extConsultar,
      ...(sel.extConsultar ? {} : { extensiones: {} }),
    });

  const alternarAgregado = (clave: string) =>
    cambiar({
      agregados: sel.agregados.includes(clave)
        ? sel.agregados.filter((c) => c !== clave)
        : [...sel.agregados, clave],
    });

  return {
    sel,
    cambiarMedida,
    cambiarExtension,
    quitarTodasLasExtensiones,
    alternarConsultaExtension,
    alternarAgregado,
  };
}
