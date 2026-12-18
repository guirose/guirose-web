import { garantias } from "@/contenido/garantia";
import {
  buscarVariante,
  esTipoMotor,
  infoTipo,
  pesoDe,
  type Altura,
  type Inclinacion,
} from "@/contenido/motores";

export type FilaFichaPdf = { etiqueta: string; valor: string };

export type FichaPdf = {
  subtitulo: string;
  etiquetas: string[];
  motor: FilaFichaPdf[];
  instalacion: FilaFichaPdf[];
  garantia: string;
};

const COLA: Record<Altura, string> = {
  15: "Cola corta",
  20: "Cola larga",
  25: "Cola extra larga",
};

const ELEVACION: Record<Inclinacion, string> = {
  Manual: "Elevación manual",
  Eléctrica: "Elevación eléctrica",
  "Gas Asistido": "Elevación a gas asistido",
};

// "Garantía de 2 años o 1,000 horas de uso", con el periodo de uso comercial de /garantia
function textoGarantia(tipo: string): string {
  const comercial = garantias
    .find((g) => g.tipo === tipo)
    ?.periodos.find((p) => p.uso === "comercial");
  if (!comercial) return "Garantía de Mercury, según sus términos";
  const anios = `${comercial.anios} ${comercial.anios === 1 ? "año" : "años"}`;
  const horas = comercial.horasMaximas
    ? ` o ${comercial.horasMaximas.toLocaleString("en-US")} horas de uso`
    : "";
  return `Garantía de ${anios}${horas}`;
}

export function fichaDelModelo(
  tipoMotor: string | null,
  modelo: string,
): FichaPdf | null {
  if (!tipoMotor || !esTipoMotor(tipoMotor)) return null;
  const encontrado = buscarVariante(tipoMotor, modelo);
  if (!encontrado) return null;
  const { motor, variante } = encontrado;
  const d = motor.datos;
  const tiempos = infoTipo[tipoMotor].nombre;
  const cola = COLA[variante.altura];

  return {
    subtitulo: `Motor fuera de borda de ${tiempos}, ${motor.hp} HP`,
    etiquetas: [
      variante.control,
      `${cola} ${variante.altura}″`,
      ELEVACION[variante.inclinacion],
    ],
    motor: [
      { etiqueta: "Potencia", valor: `${motor.hp} HP` },
      { etiqueta: "Tipo de motor", valor: d.tipoMotor },
      { etiqueta: "Número de cilindros", valor: d.cilindros },
      ...(d.valvulas
        ? [{ etiqueta: "Número de válvulas", valor: d.valvulas }]
        : []),
      { etiqueta: "Cilindrada", valor: d.cilindrada },
      { etiqueta: "Rango de operación", valor: d.rango },
      { etiqueta: "Relación de transmisión", valor: d.relacion },
    ],
    instalacion: [
      {
        etiqueta: "Altura de transmisión",
        valor: `${cola}, ${variante.altura}″`,
      },
      { etiqueta: "Peso", valor: pesoDe(variante) },
      { etiqueta: "Sistema de arranque", valor: d.arranque },
      { etiqueta: "Control de aceleración", valor: variante.control },
      { etiqueta: "Inclinación", valor: variante.inclinacion },
      ...(d.aceite ? [{ etiqueta: "Aceite de motor", valor: d.aceite }] : []),
    ],
    garantia: textoGarantia(tiempos),
  };
}