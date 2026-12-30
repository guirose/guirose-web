// Las fotos de pesca están en la potencia; las de los demás rubros, en su propia tabla
export const RUBRO_PESCA = "pesca-artesanal";

// Las columnas que hacen falta: las piden igual el script y el navegador
export const COLUMNAS_LANCHA =
  "lancha_popero,lancha_remoto,motor_fotos_rubro(mando,foto,usos(slug))";

/**
 * Las fotos en la embarcación de un modelo: una por cada rubro en el que se ofrece
 * @param {{
 *   lancha_popero: string | null,
 *   lancha_remoto: string | null,
 *   motor_fotos_rubro: { mando: string, foto: string, usos: { slug: string } | null }[],
 * }} fila la potencia, como llega de la base
 * @param {"popero" | "remoto"} mando
 * @param {string[]} usos los rubros del modelo
 * @returns {{ rubro: string, foto: string }[]}
 */
export function lanchasDe(fila, mando, usos) {
  return usos.flatMap((rubro) => {
    const foto =
      rubro === RUBRO_PESCA
        ? fila[`lancha_${mando}`]
        : fila.motor_fotos_rubro.find(
            (f) => f.mando === mando && f.usos?.slug === rubro,
          )?.foto;
    return foto ? [{ rubro, foto }] : [];
  });
}