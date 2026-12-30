"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { Aviso } from "@/panel/loteModelos";
import { usePotencia } from "@/panel/usePotencia";
import { AvisoResultado } from "../modelos/BarraLote";
import { BOTON_SECUNDARIO } from "../precios/clases";
import EditorPotencia from "./EditorPotencia";
import type { Pestanas } from "./FotosPotencia";

const ENLACE_VOLVER =
  "inline-flex min-h-11 items-center text-[15px] font-semibold text-guirose-accion hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

export default function PantallaPotencia() {
  const parametros = useSearchParams();
  const router = useRouter();
  const [aviso, setAviso] = useState<Aviso | null>(null);

  const texto = parametros.get("id") ?? "";
  const id = /^\d+$/.test(texto) ? Number(texto) : null;
  const esNuevo = id === null && parametros.get("nuevo") === "1";

  if (id === null && !esNuevo)
    return (
      <div className="flex max-w-xl flex-col items-start gap-3">
        <h1 className="text-3xl leading-tight font-bold">Potencia</h1>
        <p className="text-guirose-texto">
          Falta elegir una potencia. Entra desde la lista.
        </p>
        <Link href="/admin/potencias" className={ENLACE_VOLVER}>
          Volver a Potencias
        </Link>
      </div>
    );

  return (
    <Cargador
      key={id ?? "nuevo"}
      id={id}
      aviso={aviso}
      alCambiarAviso={setAviso}
      alCrear={(nuevo) => {
        setAviso({
          tipo: "ok",
          lineas: ["Potencia creada. Ahora sube sus fotos."],
        });
        router.replace(`/admin/potencia?id=${nuevo}`);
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
  alCrear: (id: number) => void;
}) {
  const { carga, recargar, refrescar } = usePotencia(id);
  const [pestanas, setPestanas] = useState<Pestanas>({});

  if (carga.paso === "cargando")
    return (
      <p role="status" className="text-guirose-texto">
        Cargando potencia…
      </p>
    );

  if (carga.paso === "error")
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-4">
        <h1 className="text-3xl leading-tight font-bold">Potencia</h1>
        <p className="font-semibold text-[#B3261E]">{carga.mensaje}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
            Reintentar
          </button>
          <Link href="/admin/potencias" className={BOTON_SECUNDARIO}>
            Volver a Potencias
          </Link>
        </div>
      </div>
    );

  // Al guardar, se vuelve a leer la potencia y después se muestra el mensaje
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
      <Link href="/admin/potencias" className={`${ENLACE_VOLVER} self-start`}>
        ← Potencias
      </Link>
      {aviso && (
        <AvisoResultado aviso={aviso} alCerrar={() => alCambiarAviso(null)} />
      )}
      {/* cuando llegan datos nuevos, el formulario empieza de cero con ellos */}
      <EditorPotencia
        key={carga.version}
        fila={carga.fila}
        pestanas={pestanas}
        alCambiarPestana={(mando, rubro) =>
          setPestanas((antes) => ({ ...antes, [mando]: rubro }))
        }
        alEmpezar={() => alCambiarAviso(null)}
        alAviso={alCambiarAviso}
        alTerminar={terminar}
        alCrear={alCrear}
      />
    </div>
  );
}