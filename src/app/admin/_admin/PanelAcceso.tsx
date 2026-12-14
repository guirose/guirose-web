"use client";

import type { ReactNode } from "react";
import { useAcceso } from "@/panel/useAcceso";
import { botonPrincipal, enlace } from "@/app/(sitio)/cotizacion/_cotizacion/estilos";
import FormularioCodigo from "./FormularioCodigo";
import FormularioEntrada from "./FormularioEntrada";
import FormularioRegistro from "./FormularioRegistro";

const NOMBRE_ROL = { admin: "administrador", ventas: "ventas" } as const;

function Tarjeta({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col justify-center px-5 py-14">
      <h1 className="mb-6 text-2xl leading-tight font-bold text-guirose-marino">
        {titulo}
      </h1>
      {children}
    </main>
  );
}

export default function PanelAcceso() {
  const { estado, registro, error, ocupado, entrar, confirmar, salir } =
    useAcceso();

  switch (estado.paso) {
    case "cargando":
      return (
        <Tarjeta titulo="Panel de GUIROSE">
          <p role="status" className="text-guirose-texto">
            Comprobando tu sesión…
          </p>
        </Tarjeta>
      );

    case "entrar":
      return (
        <Tarjeta titulo="Entrar al panel">
          <FormularioEntrada
            aviso={estado.aviso}
            error={error}
            ocupado={ocupado}
            onEntrar={entrar}
          />
        </Tarjeta>
      );

    case "registrar":
      return (
        <Tarjeta titulo="Activa la verificación en dos pasos">
          <FormularioRegistro
            registro={registro}
            error={error}
            ocupado={ocupado}
            onConfirmar={confirmar}
            onSalir={salir}
          />
        </Tarjeta>
      );

    case "codigo":
      return (
        <Tarjeta titulo="Escribe tu código">
          <FormularioCodigo
            texto="Abre tu app autenticadora y escribe el código de 6 números."
            boton="Confirmar"
            error={error}
            ocupado={ocupado}
            onConfirmar={confirmar}
          />
          <button type="button" onClick={salir} className={`${enlace} mt-4`}>
            Usar otra cuenta
          </button>
        </Tarjeta>
      );

    case "dentro":
      return (
        <Tarjeta titulo={`Hola, ${estado.miembro.nombre}`}>
          <p className="mb-6 text-guirose-texto">
            Entraste como {NOMBRE_ROL[estado.miembro.rol]}. Aquí irá la lista de
            modelos.
          </p>
          <button
            type="button"
            onClick={salir}
            disabled={ocupado}
            className={botonPrincipal}
          >
            Cerrar sesión
          </button>
        </Tarjeta>
      );
  }
}
