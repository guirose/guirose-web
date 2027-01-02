"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Aviso } from "@/panel/loteModelos";
import { useRubro } from "@/panel/useRubro";
import { AvisoResultado } from "../modelos/BarraLote";
import { BOTON_SECUNDARIO } from "../precios/clases";
import EditorRubro from "./EditorRubro";

const ENLACE_VOLVER =
  "inline-flex min-h-11 items-center self-start text-[15px] font-semibold text-guirose-accion hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

export default function PantallaRubro() {
  const texto = useSearchParams().get("id") ?? "";

  if (!/^\d+$/.test(texto))
    return (
      <div className="flex max-w-xl flex-col items-start gap-3">
        <h1 className="text-3xl leading-tight font-bold">Rubro</h1>
        <p className="text-guirose-texto">
          Falta elegir un rubro. Entra desde la lista.
        </p>
        <Link href="/admin/rubros" className={ENLACE_VOLVER}>
          Volver a Rubros
        </Link>
      </div>
    );
  return <Cargador key={texto} id={Number(texto)} />;
}

function Cargador({ id }: { id: number }) {
  const { carga, recargar, refrescar } = useRubro(id);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  if (carga.paso === "cargando")
    return (
      <p role="status" className="text-guirose-texto">
        Cargando rubro…
      </p>
    );

  if (carga.paso === "error")
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-4">
        <h1 className="text-3xl leading-tight font-bold">Rubro</h1>
        <p className="font-semibold text-[#B3261E]">{carga.mensaje}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
            Reintentar
          </button>
          <Link href="/admin/rubros" className={BOTON_SECUNDARIO}>
            Volver a Rubros
          </Link>
        </div>
      </div>
    );

  // Al guardar, se vuelve a leer el rubro y después se muestra el mensaje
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
      <Link href="/admin/rubros" className={ENLACE_VOLVER}>
        ← Rubros
      </Link>
      {aviso && (
        <AvisoResultado aviso={aviso} alCerrar={() => setAviso(null)} />
      )}
      {/* cuando llegan datos nuevos, el formulario empieza de cero con ellos */}
      <EditorRubro
        key={carga.version}
        detalle={carga.detalle}
        alEmpezar={() => setAviso(null)}
        alAviso={setAviso}
        alTerminar={terminar}
      />
    </div>
  );
}