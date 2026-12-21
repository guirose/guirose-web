"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Aviso } from "@/panel/loteModelos";
import { useModelo } from "@/panel/useModelo";
import { AvisoResultado } from "../modelos/BarraLote";
import { BOTON_SECUNDARIO } from "../precios/clases";
import EditorModelo from "./EditorModelo";

const ENLACE_VOLVER =
  "inline-flex min-h-11 items-center text-[15px] font-semibold text-guirose-accion hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

// Lee el número del modelo de la dirección y decide qué mostrar
export default function PantallaModelo() {
  const parametros = useSearchParams();
  const texto = parametros.get("id") ?? "";
  const id = /^\d+$/.test(texto) ? Number(texto) : null;
  const { carga, recargar, refrescar } = useModelo(id);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  if (id === null)
    return (
      <div className="flex max-w-xl flex-col items-start gap-3">
        <h1 className="text-3xl leading-tight font-bold">Modelo</h1>
        <p className="text-guirose-texto">
          Falta elegir un modelo. Entra desde la lista.
        </p>
        <Link href="/admin" className={ENLACE_VOLVER}>
          Volver a Modelos
        </Link>
      </div>
    );

  if (carga.paso === "cargando")
    return (
      <p role="status" className="text-guirose-texto">
        Cargando modelo…
      </p>
    );

  if (carga.paso === "error")
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-4">
        <h1 className="text-3xl leading-tight font-bold">Modelo</h1>
        <p className="font-semibold text-[#B3261E]">{carga.mensaje}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
            Reintentar
          </button>
          <Link href="/admin" className={BOTON_SECUNDARIO}>
            Volver a Modelos
          </Link>
        </div>
      </div>
    );

  // Al guardar, se vuelve a leer el modelo y después se muestra el mensaje
  async function terminar(resultado: Aviso) {
    const actualizo = await refrescar();
    setAviso(
      actualizo
        ? resultado
        : {
            tipo: "aviso",
            lineas: [
              ...resultado.lineas,
              "No se pudo actualizar la pantalla. Recarga la página para verla al día.",
            ],
          },
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin" className={`${ENLACE_VOLVER} self-start`}>
        ← Modelos
      </Link>
      {aviso && (
        <AvisoResultado aviso={aviso} alCerrar={() => setAviso(null)} />
      )}
      {/* cuando llegan datos nuevos, el formulario empieza de cero con ellos */}
      <EditorModelo
        key={carga.version}
        detalle={carga.detalle}
        alTerminar={terminar}
        alEmpezar={() => setAviso(null)}
      />
    </div>
  );
}