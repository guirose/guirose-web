const ABRE = 9 * 60;
const CIERRA = 17 * 60 + 30;
const CIERRA_SABADO = 13 * 60;;

export const HORARIO: { dia: string; cierra: number | null }[] = [
  { dia: "Lunes", cierra: CIERRA },
  { dia: "Martes", cierra: CIERRA },
  { dia: "Miércoles", cierra: CIERRA },
  { dia: "Jueves", cierra: CIERRA },
  { dia: "Viernes", cierra: CIERRA },
  { dia: "Sábado", cierra: CIERRA_SABADO },
  { dia: "Domingo", cierra: null },
];

function hora(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = String(minutos % 60).padStart(2, "0");
  return `${h > 12 ? h - 12 : h}:${m}\u00a0${h < 12 ? "a" : "p"}.\u00a0m.`;
}

export const textoDelDia = (cierra: number | null): string =>
  cierra === null ? "Cerrado" : `${hora(ABRE)} - ${hora(cierra)}`;

export function ahoraEnLima(minutosUtc: number) {
  const lima = new Date((minutosUtc - 5 * 60) * 60_000);
  return {
    hoy: (lima.getUTCDay() + 6) % 7,
    minuto: lima.getUTCHours() * 60 + lima.getUTCMinutes(),
  };
}

export function estado(hoy: number, minuto: number) {
  const { cierra } = HORARIO[hoy];
  if (cierra !== null && minuto >= ABRE && minuto < cierra)
    return {
      abierto: true,
      texto: `Atendiendo hasta la${cierra < 14 * 60 ? "" : "s"} ${hora(cierra)}`,
    };

  const abreHoy = cierra !== null && minuto < ABRE;
  const abreManana = HORARIO[(hoy + 1) % 7].cierra !== null;
  const cuando = abreHoy ? "hoy" : abreManana ? "mañana" : "el lunes";
  return {
    abierto: false,
    texto: `Ahora estamos fuera de horario. Volvemos ${cuando} a las ${hora(ABRE)}`,
  };
}