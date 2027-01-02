import type { FilaRubro } from "@/panel/rubros";

export const DEMORA = "El cambio sale en la web en 5 a 15 minutos.";

export const CONFLICTO =
  "Otra persona cambió este rubro antes que tú, así que no se guardó nada. Ya se cargó la versión nueva: revisa y vuelve a intentar.";

export const cuantos = (n: number) => `${n} ${n === 1 ? "modelo" : "modelos"}`;

// Qué pasa en la web al encender o apagar un rubro
export function preguntaDe(r: FilaRubro) {
  if (r.activo)
    return {
      titulo: `¿Apagar ${r.nombre}?`,
      boton: "Apagar",
      puntos: [
        "En la portada, su tarjeta vuelve a decir «Te atiende un asesor».",
        ...(r.soloAqui > 0
          ? [
              `${cuantos(r.soloAqui)} ${r.soloAqui === 1 ? "dejará" : "dejarán"} de verse en el catálogo, porque solo se ofrecen en este rubro.`,
            ]
          : []),
        "Las cotizaciones que ya se hicieron no cambian.",
      ],
    };
  return {
    titulo: `¿Activar ${r.nombre}?`,
    boton: "Activar",
    puntos: [
      "En la portada, su tarjeta dirá «Cotiza en la web».",
      r.enLaWeb === r.modelos
        ? `El catálogo mostrará sus ${cuantos(r.modelos)}.`
        : `El catálogo mostrará solo los modelos que ya están en la web: hoy ${r.enLaWeb} de ${r.modelos}.`,
    ],
  };
}

export const resultadoDe = (r: FilaRubro) =>
  `${r.nombre} ${r.activo ? "quedó apagado" : "ya está activo"}. ${DEMORA}`;

// Lo que dice al lado del interruptor
export function notaDe(r: FilaRubro, unico: boolean): string {
  if (unico) return "Es el único activo: no se puede apagar";
  if (r.activo) return "Activo";
  return r.enLaWeb === 0
    ? "Primero muestra en la web uno de sus modelos"
    : "Apagado";
}