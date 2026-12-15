import { notFound } from "next/navigation";
import { MENU, elementoDe } from "../_admin/menu";
import Seccion from "../_admin/Seccion";

type Props = { params: Promise<{ seccion: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return MENU.filter((e) => e.clave !== "modelos").map((e) => ({
    seccion: e.clave,
  }));
}

export default async function PaginaSeccion({ params }: Props) {
  const { seccion } = await params;
  if (seccion === "modelos" || !elementoDe(seccion)) notFound();
  return <Seccion clave={seccion} />;
}
