import type { Metadata } from "next";
import { ruta } from "@/ruta";
import LayoutSitio from "./(sitio)/layout";

export const metadata: Metadata = {
  title: "Página no encontrada | GUIROSE",
};

// Esta página sale para cualquier dirección que no existe
export default function NoEncontrada() {
  return (
    <LayoutSitio>
      <main className="mx-auto flex min-h-[50vh] w-full max-w-xl flex-col items-start justify-center gap-4 px-5 py-16">
        <h1 className="text-3xl font-bold text-guirose-marino">
          Página no encontrada
        </h1>
        <p className="text-guirose-texto">
          La dirección que abriste no existe o cambió de lugar.
        </p>
        <a
          href={ruta("/")}
          className="inline-flex min-h-11 items-center font-semibold text-guirose-accion hover:underline"
        >
          Volver al inicio
        </a>
      </main>
    </LayoutSitio>
  );
}