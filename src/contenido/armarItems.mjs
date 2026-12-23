const ES_ELEGIBLE = new Set(["medida", "opcional"]);

const normal = (t) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();

export const claveDe = (descripcion) =>
  normal(descripcion)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Las columnas que hacen falta: las piden igual el script y el navegador
export const COLUMNAS_EQUIPO =
  "modelo_accesorios(categoria,grupo,cantidad,orden,accesorios(descripcion,nombre,foto,familia,pies,marca,material,variante,familias(sistema,orden)))";

export function armarItems(filas) {
  const errores = [];
  const vistas = new Map();

  const items = [...filas]
    .filter((fila) => fila.accesorios)
    .sort((a, b) => a.orden - b.orden)
    .map((fila) => {
      const a = fila.accesorios;
      let clave = claveDe(a.descripcion);
      if (!a.familias)
        errores.push(
          `"${a.descripcion}" no tiene su familia en la tabla familias`,
        );

      const elegible = ES_ELEGIBLE.has(fila.categoria);
      if (vistas.has(clave)) {
        // Dos piezas con la misma descripción solo se aceptan si el cliente no elige entre ellas
        if (elegible || vistas.get(clave))
          errores.push(`"${a.descripcion}" está repetido`);
        let n = 2;
        while (vistas.has(`${clave}-${n}`)) n++;
        clave = `${clave}-${n}`;
      }
      vistas.set(clave, elegible);

      return {
        clave,
        descripcion: a.descripcion,
        categoria: fila.categoria,
        cantidad: fila.cantidad ?? "elige",
        ...(fila.grupo ? { grupo: fila.grupo } : {}),
        familia: a.familia,
        ...(a.familias?.sistema ? { sistema: a.familias.sistema } : {}),
        ordenFamilia: a.familias?.orden ?? 100,
        ...(a.nombre ? { nombre: a.nombre } : {}),
        ...(a.foto ? { foto: a.foto } : {}),
        ...(a.marca ? { marca: a.marca } : {}),
        ...(a.variante ? { variante: a.variante } : {}),
        ...(a.material ? { material: a.material } : {}),
        ...(a.pies != null ? { pies: Number(a.pies) } : {}),
      };
    });

  return { items, errores };
}
