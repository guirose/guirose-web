"use client";

import { createContext, useContext } from "react";
import type { Miembro } from "./acceso";

// Lo que el panel reparte a todas sus pantallas: quién entró y cómo salir
type ValorPanel = { miembro: Miembro; salir: () => Promise<void> };

const ContextoPanel = createContext<ValorPanel | null>(null);

export const ProveedorPanel = ContextoPanel.Provider;

export function useMiembro(): ValorPanel {
  const valor = useContext(ContextoPanel);
  if (!valor) throw new Error("useMiembro solo se puede usar dentro del panel.");
  return valor;
}