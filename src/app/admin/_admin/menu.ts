import type { ElementType } from "react";
import {
  ClipboardTextIcon,
  ClockCounterClockwiseIcon,
  LightningIcon,
  ListBulletsIcon,
  TagIcon,
  UsersIcon,
  WrenchIcon,
} from "@phosphor-icons/react/ssr";

export type ElementoMenu = {
  clave: string;
  href: string;
  texto: string;
  Icono: ElementType;
  soloAdmin?: boolean;
};

// Las secciones del panel, en el orden del menú lateral
export const MENU: ElementoMenu[] = [
  { clave: "modelos", href: "/admin", texto: "Modelos", Icono: ListBulletsIcon },
  { clave: "potencias", href: "/admin/potencias", texto: "Potencias", Icono: LightningIcon },
  { clave: "accesorios", href: "/admin/accesorios", texto: "Accesorios", Icono: WrenchIcon },
  { clave: "revision", href: "/admin/revision", texto: "Revisión", Icono: ClipboardTextIcon },
  { clave: "rubros", href: "/admin/rubros", texto: "Rubros", Icono: TagIcon },
  { clave: "historial", href: "/admin/historial", texto: "Historial", Icono: ClockCounterClockwiseIcon },
  { clave: "cuentas", href: "/admin/cuentas", texto: "Cuentas", Icono: UsersIcon, soloAdmin: true },
];

export function elementoDe(clave: string): ElementoMenu | undefined {
  return MENU.find((e) => e.clave === clave);
}

// ¿Está la persona en esa sección? "Modelos" también cubre /admin/modelos/...
export function esActivo(href: string, ruta: string): boolean {
  if (href === "/admin") return ruta === "/admin" || ruta.startsWith("/admin/modelos");
  return ruta === href || ruta.startsWith(`${href}/`);
}