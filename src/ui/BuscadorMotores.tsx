"use client";

import { useState } from "react";
import Link from "next/link";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/ssr";
import { infoTipo, motores, ofrecidas, rutaDe } from "@/contenido/motores";

const LISTA = motores
  .filter((m) => ofrecidas(m).length > 0)
  .map((m) => ({
    hp: m.hp,
    tiempos: infoTipo[m.tipo].nombre,
    href: rutaDe(m),
    texto: [
      `${m.hp} hp`,
      infoTipo[m.tipo].nombre,
      m.linea,
      ...ofrecidas(m).map((v) => v.codigo),
    ]
      .join(" ")
      .toLowerCase(),
  }));

function buscar(escrito: string) {
  const texto = escrito.toLowerCase().trim();
  const contiene = (m: (typeof LISTA)[number], parte: string) =>
    ` ${m.texto}`.includes(` ${parte}`);
  const conLaFrase = LISTA.filter((m) => contiene(m, texto));
  if (conLaFrase.length > 0) return conLaFrase;
  const palabras = texto.split(/\s+/);
  return LISTA.filter((m) => palabras.every((p) => contiene(m, p)));
}

// Lo que se abre con la lupa: filtra los motores por potencia o por modelo
export default function BuscadorMotores({
  alElegir,
}: {
  alElegir: () => void;
}) {
  const [escrito, setEscrito] = useState("");
  const encontrados = buscar(escrito);

  return (
    <div role="search">
      <label className="flex h-14 items-center gap-3 rounded-xl border-2 border-[#9FB9D0] px-5 focus-within:border-guirose-accion">
        <span className="sr-only">Buscar un motor</span>
        <MagnifyingGlassIcon aria-hidden="true" className="h-[22px] w-[22px]" />
        <input
          type="search"
          autoFocus
          value={escrito}
          onChange={(e) => setEscrito(e.target.value)}
          placeholder="Busca un motor: 60 HP, 115EXLPT"
          className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-[#50667C]"
        />
      </label>
      <p role="status" className="mt-4 mb-2 text-[15px] text-[#50667C]">
        {encontrados.length === 0
          ? "No encontramos ese motor. Prueba con la potencia, por ejemplo 60."
          : escrito.trim()
            ? "Motores encontrados"
            : "Todos los motores"}
      </p>
      <ul className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
        {encontrados.map((m) => (
          <li key={m.href}>
            <Link
              href={m.href}
              onClick={alElegir}
              className="flex min-h-[46px] items-center gap-1.5 rounded-xl bg-guirose-espuma px-3 text-base transition-colors duration-150 hover:bg-guirose-espuma-fuerte sm:px-[18px]"
            >
              <b className="font-semibold">{m.hp} HP</b> {m.tiempos}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}