import { useEffect, useRef } from "react";
import type { Estado } from "./acceso";

// Tiempo sin actividad: 2 horas = cerrar sesion
export const LIMITE_INACTIVIDAD_MS = 2 * 60 * 60 * 1000;

const CLAVE = "guirose-panel-actividad";
const REVISAR_CADA_MS = 30 * 1000;
const ANOTAR_CADA_MS = 15 * 1000;
const EVENTOS = ["pointerdown", "keydown", "scroll", "touchstart"] as const;

function leer(): number | null {
  try {
    const valor = Number(localStorage.getItem(CLAVE));
    return valor > 0 ? valor : null;
  } catch {
    return null;
  }
}

function anotar() {
  try {
    localStorage.setItem(CLAVE, String(Date.now()));
  } catch {
    // Si el navegador no deja guardar, solo se pierde la mejora entre pestañas
  }
}

function borrar() {
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    // Nada que hacer
  }
}

export function useInactividad(paso: Estado["paso"], alExpirar: () => void) {
  const expirar = useRef(alExpirar);
  useEffect(() => {
    expirar.current = alExpirar;
  });

  useEffect(() => {
    // Mientras se comprueba la sesión guardada no se toca nada
    if (paso === "cargando") return;

    if (paso !== "dentro") {
      borrar();
      return;
    }

    const ultima = leer();
    if (ultima !== null && Date.now() - ultima > LIMITE_INACTIVIDAD_MS) {
      expirar.current();
      return;
    }
    if (ultima === null) anotar();

    let ultimaEscritura = 0;
    function actividad() {
      const ahora = Date.now();
      if (ahora - ultimaEscritura < ANOTAR_CADA_MS) return;
      ultimaEscritura = ahora;
      anotar();
    }

    function revisar() {
      const anotada = leer();
      if (anotada !== null && Date.now() - anotada > LIMITE_INACTIVIDAD_MS) {
        expirar.current();
      }
    }

    for (const evento of EVENTOS) {
      window.addEventListener(evento, actividad, { passive: true });
    }
    window.addEventListener("focus", revisar);
    document.addEventListener("visibilitychange", revisar);
    const reloj = setInterval(revisar, REVISAR_CADA_MS);

    return () => {
      for (const evento of EVENTOS)
        window.removeEventListener(evento, actividad);
      window.removeEventListener("focus", revisar);
      document.removeEventListener("visibilitychange", revisar);
      clearInterval(reloj);
    };
  }, [paso]);
}
