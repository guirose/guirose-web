import { useSyncExternalStore } from "react";
import { ACTIVAS } from "./actividades";

const LLAVE = "guirose:actividad";

const oyentes = new Set<() => void>();
let respaldo: string | null = null; // por si el navegador no deja guardar

function leer(): string | null {
  let guardada = respaldo;
  try {
    guardada = window.sessionStorage.getItem(LLAVE);
  } catch {
    // se queda con el respaldo
  }
  // con un solo rubro activo no hay nada que filtrar
  if (ACTIVAS.length < 2) return null;
  return ACTIVAS.some((a) => a.slug === guardada) ? guardada : null;
}

export function guardarActividad(slug: string | null) {
  respaldo = slug;
  try {
    if (slug) window.sessionStorage.setItem(LLAVE, slug);
    else window.sessionStorage.removeItem(LLAVE);
  } catch {
    // queda el respaldo en memoria
  }
  oyentes.forEach((avisar) => avisar());
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  window.addEventListener("pageshow", oyente);
  return () => {
    oyentes.delete(oyente);
    window.removeEventListener("pageshow", oyente);
  };
}

const sinActividad = () => null; // al construir la página todavía no hay cliente

// La actividad que eligió el cliente
export function useActividad(): string | null {
  return useSyncExternalStore(suscribir, leer, sinActividad);
}