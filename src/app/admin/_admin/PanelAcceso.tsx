"use client";

import type { ReactNode } from "react";
import type { Estado, Registro } from "@/panel/acceso";
import { enlace } from "@/app/(sitio)/cotizacion/_cotizacion/estilos";
import FormularioCodigo from "./FormularioCodigo";
import FormularioEntrada from "./FormularioEntrada";
import FormularioRegistro from "./FormularioRegistro";

type Props = {
  estado: Exclude<Estado, { paso: "dentro" }>;
  registro: Registro | null;
  error: string;
  ocupado: boolean;
  onEntrar: (correo: string, clave: string) => void;
  onConfirmar: (codigo: string) => void;
  onSalir: () => void;
};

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

export default function PanelAcceso({
  estado,
  registro,
  error,
  ocupado,
  onEntrar,
  onConfirmar,
  onSalir,
}: Props) {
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
            onEntrar={onEntrar}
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
            onConfirmar={onConfirmar}
            onSalir={onSalir}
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
            onConfirmar={onConfirmar}
          />
          <button type="button" onClick={onSalir} className={`${enlace} mt-4`}>
            Usar otra cuenta
          </button>
        </Tarjeta>
      );
  }
}
