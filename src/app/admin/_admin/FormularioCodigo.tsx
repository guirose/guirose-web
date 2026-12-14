"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import MensajeError from "@/app/(sitio)/cotizacion/_cotizacion/MensajeError";
import {
  ayuda,
  botonPrincipal,
  caja,
  etiqueta,
} from "@/app/(sitio)/cotizacion/_cotizacion/estilos";

type Props = {
  texto: string;
  boton: string;
  error: string;
  ocupado: boolean;
  onConfirmar: (codigo: string) => void;
  children?: ReactNode;
};

// Campo de 6 números. Lo usan "Escribe tu código" y "Activa la verificación".
export default function FormularioCodigo({
  texto,
  boton,
  error,
  ocupado,
  onConfirmar,
  children,
}: Props) {
  const [codigo, setCodigo] = useState("");

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    onConfirmar(codigo);
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      <p className={ayuda}>{texto}</p>
      {children}

      <div>
        <label htmlFor="codigo" className={etiqueta}>
          Código de 6 números
        </label>
        <input
          id="codigo"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7} // deja espacio por si la app lo muestra como "123 456"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          className={`${caja(error)} tracking-[0.3em]`}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "error-codigo" : undefined}
        />
        <div role="alert">
          <MensajeError id="error-codigo" texto={error} />
        </div>
      </div>

      <button
        type="submit"
        disabled={ocupado}
        className={`${botonPrincipal} disabled:opacity-60`}
      >
        {ocupado ? "Comprobando…" : boton}
      </button>
    </form>
  );
}
