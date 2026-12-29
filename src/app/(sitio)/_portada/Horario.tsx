"use client";

import { useSyncExternalStore } from "react";
import { ahoraEnLima, estado, HORARIO, textoDelDia } from "@/contenido/horario";

function cadaMedioMinuto(avisar: () => void) {
  const reloj = window.setInterval(avisar, 30_000);
  return () => window.clearInterval(reloj);
}
const minutoActual = () => Math.floor(Date.now() / 60_000);
const sinReloj = () => null;

export default function Horario() {
  const minutosUtc = useSyncExternalStore<number | null>(
    cadaMedioMinuto,
    minutoActual,
    sinReloj,
  );
  const ahora = minutosUtc === null ? null : ahoraEnLima(minutosUtc);
  const { abierto, texto } = ahora
    ? estado(ahora.hoy, ahora.minuto)
    : { abierto: false, texto: "Atendemos de lunes a sábado" };

  return (
    <div className="mx-auto w-full max-w-[430px] rounded-lg bg-white px-5 py-[22px] text-guirose-marino shadow-[0_34px_70px_rgb(2_14_28/0.5)] lg:rotate-[1.4deg] xl:p-7">
      <h3 className="text-2xl leading-tight font-bold tracking-[-0.02em]">
        Horario de atención
      </h3>
      <p
        role="status"
        className="mt-3 inline-flex min-h-10 items-center gap-2.5 rounded-[20px] bg-guirose-espuma px-4 py-1.5 text-[15px] leading-snug font-semibold"
      >
        <span
          aria-hidden="true"
          data-abierto={abierto || undefined}
          className="horario-luz"
        />
        {texto}
      </p>
      <ul className="-mx-2.5 mt-4">
        {HORARIO.map(({ dia, cierra }, i) => {
          const esHoy = i === ahora?.hoy;
          return (
            <li
              key={dia}
              aria-current={esHoy ? "date" : undefined}
              className={`flex min-h-[46px] items-center justify-between gap-3 rounded-[10px] px-3.5 py-1.5 text-base ${
                esHoy ? "bg-guirose-marino text-white" : "text-guirose-texto"
              }`}
            >
              <b className={esHoy ? "text-[#FFC533]" : "text-guirose-marino"}>
                {dia}
              </b>
              <span className="whitespace-nowrap">{textoDelDia(cierra)}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm leading-normal text-[#50667c]">
        En feriados, confirma el horario por WhatsApp.
      </p>
    </div>
  );
}