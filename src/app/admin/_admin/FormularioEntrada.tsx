"use client";

import { useState, type FormEvent } from "react";
import MensajeError from "@/app/(sitio)/cotizacion/_cotizacion/MensajeError";
import {
  ayuda,
  botonPrincipal,
  caja,
  etiqueta,
} from "@/app/(sitio)/cotizacion/_cotizacion/estilos";

type Props = {
  aviso?: string;
  error: string;
  ocupado: boolean;
  onEntrar: (correo: string, clave: string) => void;
};

export default function FormularioEntrada({
  aviso,
  error,
  ocupado,
  onEntrar,
}: Props) {
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");

  function enviar(evento: FormEvent) {
    evento.preventDefault(); // evita que el navegador recargue la página
    onEntrar(correo, clave);
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      <p className={ayuda}>Solo para el equipo de GUIROSE.</p>
      {aviso && <MensajeError id="aviso-acceso" texto={aviso} />}

      <div>
        <label htmlFor="correo" className={etiqueta}>
          Correo
        </label>
        <input
          id="correo"
          type="email"
          autoComplete="username"
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          className={caja()}
        />
      </div>

      <div>
        <label htmlFor="clave" className={etiqueta}>
          Contraseña
        </label>
        <input
          id="clave"
          type="password"
          autoComplete="current-password"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          className={caja(error)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "error-acceso" : undefined}
        />
        <div role="alert">
          <MensajeError id="error-acceso" texto={error} />
        </div>
      </div>

      <button
        type="submit"
        disabled={ocupado}
        className={`${botonPrincipal} disabled:opacity-60`}
      >
        {ocupado ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
