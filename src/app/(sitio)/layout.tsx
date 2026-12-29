import type { ReactNode } from "react";
import { EMPRESA } from "@/contenido/legal";
import { ASESOR, MENU } from "@/contenido/navegacion";
import Encabezado from "@/ui/Encabezado";
import PieDePagina from "@/ui/PieDePagina";

export default function LayoutSitio({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <Encabezado menu={MENU} asesor={ASESOR} direccion={EMPRESA.domicilio} />
      {children}
      <PieDePagina />
    </>
  );
}