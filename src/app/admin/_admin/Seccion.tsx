"use client";

import { useMiembro } from "@/panel/contexto";
import { elementoDe } from "./menu";
import ListaAccesorios from "./accesorios/ListaAccesorios";
import PantallaCotizaciones from "./cotizaciones/PantallaCotizaciones";
import PantallaKits from "./kits/PantallaKits";
import ListaPotencias from "./potencias/ListaPotencias";
import PantallaPrecios from "./precios/PantallaPrecios";
import PantallaRubros from "./rubros/PantallaRubros";

export default function Seccion({ clave }: { clave: string }) {
  const { miembro } = useMiembro();
  const elemento = elementoDe(clave);
  if (!elemento) return null;

  const sinPermiso = elemento.soloAdmin && miembro.rol !== "admin";

  if (clave === "potencias" && !sinPermiso) return <ListaPotencias />;
  if (clave === "accesorios" && !sinPermiso) return <ListaAccesorios />;
  if (clave === "precios" && !sinPermiso) return <PantallaPrecios />;
  if (clave === "cotizaciones" && !sinPermiso) return <PantallaCotizaciones />
  if (clave === "kits" && !sinPermiso) return <PantallaKits />;
  if (clave === "rubros" && !sinPermiso) return <PantallaRubros />;

  return (
    <div className="flex max-w-2xl flex-col gap-2">
      <h1 className="text-3xl leading-tight font-bold">{elemento.texto}</h1>
      <p className="text-guirose-texto">
        {sinPermiso
          ? "Esta sección es solo para administradores."
          : "Esta pantalla se está construyendo."}
      </p>
    </div>
  );
}