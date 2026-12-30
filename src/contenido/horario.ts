const ABRE = 9 * 60;
const CIERRA = 17 * 60 + 30;
const CIERRA_SABADO = 13 * 60;
const UN_DIA = 24 * 60 * 60_000;

// cierra: null = ese día no se atiende
const SEMANA: { dia: string; cierra: number | null }[] = [
  { dia: "Lunes", cierra: CIERRA },
  { dia: "Martes", cierra: CIERRA },
  { dia: "Miércoles", cierra: CIERRA },
  { dia: "Jueves", cierra: CIERRA },
  { dia: "Viernes", cierra: CIERRA },
  { dia: "Sábado", cierra: CIERRA_SABADO },
  { dia: "Domingo", cierra: null },
];

// Los feriados en que se cierra, como día/mes. Se repiten todos los años.
// Si un feriado sí atienden, se borra su línea
const FERIADOS: Record<string, string> = {
  "1/1": "Año Nuevo",
  "1/5": "Día del Trabajo",
  "7/6": "Día de la Bandera",
  "29/6": "San Pedro y San Pablo",
  "23/7": "Día de la Fuerza Aérea",
  "28/7": "Fiestas Patrias",
  "29/7": "Fiestas Patrias",
  "6/8": "Batalla de Junín",
  "30/8": "Santa Rosa de Lima",
  "8/10": "Combate de Angamos",
  "1/11": "Todos los Santos",
  "8/12": "Inmaculada Concepción",
  "9/12": "Batalla de Ayacucho",
  "25/12": "Navidad",
};

function pascua(anio: number): number {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = b - Math.floor(b / 4) - Math.floor((8 * b + 13) / 25);
  const h = (19 * a + d + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Date.UTC(anio, Math.floor(n / 31) - 1, (n % 31) + 1);
}

function feriado(fecha: Date): string | undefined {
  const anio = fecha.getUTCFullYear();
  const dia = Date.UTC(anio, fecha.getUTCMonth(), fecha.getUTCDate());
  const faltan = (pascua(anio) - dia) / UN_DIA;
  if (faltan === 3) return "Jueves Santo";
  if (faltan === 2) return "Viernes Santo";
  return FERIADOS[`${fecha.getUTCDate()}/${fecha.getUTCMonth() + 1}`];
}

// 1050 -> "5:30 p. m."
function hora(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = String(minutos % 60).padStart(2, "0");
  return `${h > 12 ? h - 12 : h}:${m}\u00a0${h < 12 ? "a" : "p"}.\u00a0m.`;
}

const horasDe = (cierra: number | null): string =>
  cierra === null ? "Cerrado" : `${hora(ABRE)} - ${hora(cierra)}`;

// Lo que se ve antes de saber la hora del visitante
export const HORARIO_SIN_RELOJ = {
  hoy: -1,
  abierto: false,
  texto: "Atendemos de lunes a sábado",
  dias: SEMANA.map(({ dia, cierra }) => ({ dia, horas: horasDe(cierra) })),
};

export function leerHorario(minutosUtc: number) {
  // Perú siempre está 5 horas detrás de la hora UTC
  const lima = (minutosUtc - 5 * 60) * 60_000;
  const fecha = new Date(lima);
  const minuto = fecha.getUTCHours() * 60 + fecha.getUTCMinutes();
  const hoy = (fecha.getUTCDay() + 6) % 7; // 0 = lunes

  // el día que cae "n" días después de hoy (n puede ser negativo)
  const enDias = (n: number) => {
    const { dia, cierra } = SEMANA[(hoy + n + 7) % 7];
    const fiesta = feriado(new Date(lima + n * UN_DIA));
    return { dia, fiesta, cierra: fiesta ? null : cierra };
  };

  const dias = SEMANA.map(({ dia }, i) => {
    const { fiesta, cierra } = enDias(i - hoy);
    return { dia, horas: fiesta ? "Feriado" : horasDe(cierra) };
  });

  const { cierra, fiesta } = enDias(0);
  if (cierra !== null && minuto >= ABRE && minuto < cierra) {
    const las = cierra < 14 * 60 ? "la" : "las";
    const texto = `Atendiendo hasta ${las} ${hora(cierra)}`;
    return { hoy, abierto: true, texto, dias };
  }

  // busca el próximo día que se atiende
  let n = cierra !== null && minuto < ABRE ? 0 : 1;
  while (enDias(n).cierra === null) n++;
  const cuando = ["hoy", "mañana"][n] ?? `el ${enDias(n).dia.toLowerCase()}`;
  const motivo = fiesta
    ? `Hoy es feriado: ${fiesta}`
    : "Ahora estamos fuera de horario";
  const texto = `${motivo}. Volvemos ${cuando} a las ${hora(ABRE)}`;
  return { hoy, abierto: false, texto, dias };
}