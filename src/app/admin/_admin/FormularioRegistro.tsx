"use client";

import { enlace } from "@/app/(sitio)/cotizacion/_cotizacion/estilos";
import MensajeError from "@/app/(sitio)/cotizacion/_cotizacion/MensajeError";
import type { Registro } from "@/panel/acceso";
import FormularioCodigo from "./FormularioCodigo";

type Props = {
  registro: Registro | null; // null mientras se prepara el código QR
  error: string;
  ocupado: boolean;
  onConfirmar: (codigo: string) => void;
  onSalir: () => void;
};

export default function FormularioRegistro({
  registro,
  error,
  ocupado,
  onConfirmar,
  onSalir,
}: Props) {
  if (!registro) {
    // Todavía no hay QR: o está cargando o falló (y entonces hay un error)
    return error ? (
      <div role="alert">
        <MensajeError id="error-registro" texto={error} />
      </div>
    ) : (
      <p role="status" className="text-guirose-texto">
        Preparando el código…
      </p>
    );
  }

  return (
    <>
      <FormularioCodigo
        texto="1. Instala una app autenticadora en tu celular (Google Authenticator, Microsoft Authenticator u otra). 2. Escanea este código con la app. 3. Escribe aquí el código de 6 números que te muestre."
        boton="Activar y entrar"
        error={error}
        ocupado={ocupado}
        onConfirmar={onConfirmar}
      >
        {/* El QR llega de Supabase como una imagen en texto (data:image/svg+xml...). */}
        {/* next/image no sirve para eso, por eso se usa <img>. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={registro.qr}
          alt="Código QR para vincular tu app autenticadora"
          width={192}
          height={192}
          className="mx-auto rounded-xl border border-guirose-borde bg-white p-2"
        />
        <details className="text-[15px] text-guirose-texto">
          <summary className="cursor-pointer font-semibold">
            ¿No puedes escanear el código?
          </summary>
          <p className="mt-2">Escribe esta clave en la app:</p>
          <code className="mt-1 block break-all rounded-lg bg-guirose-gris p-3 select-all">
            {registro.clave}
          </code>
        </details>
      </FormularioCodigo>
      <button type="button" onClick={onSalir} className={`${enlace} mt-4`}>
        Usar otra cuenta
      </button>
    </>
  );
}