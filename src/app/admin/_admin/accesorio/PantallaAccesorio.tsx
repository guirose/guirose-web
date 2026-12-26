"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { Aviso } from "@/panel/loteModelos";
import { useAccesorio } from "@/panel/useAccesorio";
import { AvisoResultado } from "../modelos/BarraLote";
import { BOTON_SECUNDARIO } from "../precios/clases";
import EditorAccesorio from "./EditorAccesorio";

const ENLACE_VOLVER =
  "inline-flex min-h-11 items-center text-[15px] font-semibold text-guirose-accion hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

export default function PantallaAccesorio() {
  const parametros = useSearchParams();
  const router = useRouter();
  const [aviso, setAviso] = useState<Aviso | null>(null);

  const texto = parametros.get("id") ?? "";
  const id = /^\d+$/.test(texto) ? Number(texto) : null;
  const esNuevo = id === null && parametros.get("nuevo") === "1";

  if (id === null && !esNuevo)
    return (
      <div className="flex max-w-xl flex-col items-start gap-3">
        <h1 className="text-3xl leading-tight font-bold">Accesorio</h1>
        <p className="text-guirose-texto">
          Falta elegir un accesorio. Entra desde la lista.
        </p>
        <Link href="/admin/accesorios" className={ENLACE_VOLVER}>
          Volver a Accesorios
        </Link>
      </div>
    );

  return (
    <Cargador
      key={id ?? "nuevo"}
      id={id}
      aviso={aviso}
      alCambiarAviso={setAviso}
      alCrear={(nuevo, fotoFallida) => {
        setAviso(
          fotoFallida
            ? {
                tipo: "aviso",
                lineas: [
                  `El accesorio se creó, pero sin su foto: ${fotoFallida}`,
                  "Vuelve a subirla aquí, en «Foto del accesorio».",
                ],
              }
            : {
                tipo: "ok",
                lineas: [
                  "Accesorio creado. Agrégalo al equipamiento de los modelos que lo llevan.",
                ],
              },
        );
        router.replace(`/admin/accesorio?id=${nuevo}`);
      }}
    />
  );
}

function Cargador({
  id,
  aviso,
  alCambiarAviso,
  alCrear,
}: {
  id: number | null;
  aviso: Aviso | null;
  alCambiarAviso: (aviso: Aviso | null) => void;
  alCrear: (id: number, fotoFallida?: string) => void;
}) {
  const { carga, recargar, refrescar } = useAccesorio(id);

  if (carga.paso === "cargando")
    return (
      <p role="status" className="text-guirose-texto">
        Cargando accesorio…
      </p>
    );

  if (carga.paso === "error")
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-4">
        <h1 className="text-3xl leading-tight font-bold">Accesorio</h1>
        <p className="font-semibold text-[#B3261E]">{carga.mensaje}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
            Reintentar
          </button>
          <Link href="/admin/accesorios" className={BOTON_SECUNDARIO}>
            Volver a Accesorios
          </Link>
        </div>
      </div>
    );

  // Al guardar, se vuelve a leer el accesorio y después se muestra el mensaje
  async function terminar(resultado: Aviso) {
    const actualizo = await refrescar();
    alCambiarAviso(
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
      <Link href="/admin/accesorios" className={`${ENLACE_VOLVER} self-start`}>
        ← Accesorios
      </Link>
      {aviso && (
        <AvisoResultado aviso={aviso} alCerrar={() => alCambiarAviso(null)} />
      )}
      {/* cuando llegan datos nuevos, el formulario empieza de cero con ellos */}
      <EditorAccesorio
        key={carga.version}
        detalle={carga.detalle}
        alEmpezar={() => alCambiarAviso(null)}
        alAviso={alCambiarAviso}
        alTerminar={terminar}
        alCrear={alCrear}
      />
    </div>
  );
}