"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import PantallaCotizacion from "../_admin/cotizaciones/PantallaCotizacion";
import { BOTON_SECUNDARIO } from "../_admin/precios/clases";

// Un identificador de cotización tiene la forma de un UUID
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Contenido() {
  const id = useSearchParams().get("id") ?? "";
  if (!UUID.test(id))
    return (
      <div className="flex max-w-xl flex-col items-start gap-4">
        <h1 className="text-3xl leading-tight font-bold">Cotización</h1>
        <p className="text-guirose-texto">
          No se encontró esa cotización. Vuelve a la lista y elige una.
        </p>
        <Link href="/admin/cotizaciones" className={BOTON_SECUNDARIO}>
          Volver a cotizaciones
        </Link>
      </div>
    );
  return <PantallaCotizacion id={id} />;
}

export default function PaginaCotizacion() {
  return (
    <Suspense
      fallback={
        <p role="status" className="text-guirose-texto">
          Cargando la cotización…
        </p>
      }
    >
      <Contenido />
    </Suspense>
  );
}