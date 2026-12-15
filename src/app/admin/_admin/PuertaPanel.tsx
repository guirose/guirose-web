"use client";

import type { ReactNode } from "react";
import { ProveedorPanel } from "@/panel/contexto";
import { useAcceso } from "@/panel/useAcceso";
import { useInactividad } from "@/panel/useInactividad";
import Armazon from "./Armazon";
import PanelAcceso from "./PanelAcceso";

export default function PuertaPanel({ children }: { children: ReactNode }) {
  const { estado, registro, error, ocupado, entrar, confirmar, salir, cerrarPorInactividad } =
    useAcceso();

  // Cierra la sesión sola si pasan 2 horas sin actividad
  useInactividad(estado.paso, cerrarPorInactividad);

  if (estado.paso === "dentro") {
    return (
      <ProveedorPanel value={{ miembro: estado.miembro, salir }}>
        <Armazon>{children}</Armazon>
      </ProveedorPanel>
    );
  }

  return (
    <PanelAcceso
      estado={estado}
      registro={registro}
      error={error}
      ocupado={ocupado}
      onEntrar={entrar}
      onConfirmar={confirmar}
      onSalir={salir}
    />
  );
}