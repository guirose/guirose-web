import type { ReactNode } from "react";
import { ASESOR, MENU } from "@/contenido/navegacion";
import Encabezado from "@/ui/Encabezado";
import PieDePagina from "@/ui/PieDePagina";

export default function LayoutSitio({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <Encabezado menu={MENU} asesor={ASESOR} />
      {children}
      <PieDePagina />
    </>
  );
}