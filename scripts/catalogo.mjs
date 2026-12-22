import { createClient } from "@supabase/supabase-js";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const SALIDA = "src/contenido/catalogo.json";
const SALIDA_VERSION = "public/version-catalogo.json";

const CONSULTA = `
  tipo, hp, linea, descripcion, datos_tipo, cilindros, valvulas, cilindrada,
  rango_rpm, relacion, aceite, orden, foto_popero, lancha_popero, foto_remoto, lancha_remoto,
  modelos (
    codigo, arranque, cola, mando, elevacion, peso_kg, disponibilidad, orden, foto,
    modelo_accesorios (
      categoria, grupo, cantidad, orden,
      accesorios ( 
        descripcion, nombre, foto, familia, pies, marca, material, variante,
        familias ( sistema, orden )
      )
    )
  )`;

// Valores de la base -> textos que ya usa la web
const CONTROL = { popero: "Mando popero", remoto: "Control remoto" };
const INCLINACION = { manual: "Manual", electrica: "Eléctrica", gas: "Gas Asistido" };
const ARRANQUE = { M: "Manual", E: "Eléctrico" };

const normal = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const claveDe = (descripcion) =>
  normal(descripcion).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const ES_ELEGIBLE = new Set(["medida", "opcional"]);

const porOrden = (a, b) => a.orden - b.orden;

// Arma el catálogo a partir de lo que devuelve Supabase y lanza un error si falta algo
export function armarCatalogo(filas, filasUsos = []) {
  const errores = [];
  const avisos = [];
  const motores = [];
  const equipamiento = [];

  for (const mo of [...filas].sort(
    (a, b) => a.tipo.localeCompare(b.tipo) || porOrden(a, b),
  )) {
    const nombre = `${mo.tipo} ${mo.hp} HP`;
    const modelos = [...mo.modelos].sort(porOrden);

    // un motor sin modelos ofrecidos no se muestra
    if (modelos.length === 0) {
      avisos.push(`${nombre}: no tiene modelos ofrecidos, no se muestra`);
      continue;
    }

    const arranques = new Set(modelos.map((m) => m.arranque));
    if (arranques.size > 1)
      errores.push(`${nombre}: sus modelos tienen arranques distintos`);

    // Cada mando tiene su foto del motor y su foto en la embarcación
    const FOTOS = {
      popero: { motor: mo.foto_popero, lancha: mo.lancha_popero },
      remoto: { motor: mo.foto_remoto, lancha: mo.lancha_remoto },
    };
    // La tarjeta del catálogo usa la del popero y, si no hay, la del remoto
    const fotoTarjeta = ["popero", "remoto"]
      .filter((mando) => modelos.some((m) => m.mando === mando))
      .map((mando) => FOTOS[mando].motor)
      .find(Boolean);

    const variantes = modelos.map((m) => {
      const foto = m.foto ?? FOTOS[m.mando].motor;
      const fotoLancha = FOTOS[m.mando].lancha;
      if (m.peso_kg == null)
        errores.push(`${mo.tipo} ${m.codigo}: falta el peso`);
      return {
        codigo: m.codigo,
        altura: m.cola,
        peso: Number(m.peso_kg),
        control: CONTROL[m.mando],
        inclinacion: INCLINACION[m.elevacion],
        ...(foto ? { foto } : {}),
        ...(fotoLancha ? { fotoLancha } : {}),
      };
    });
    // sin foto en la base, la web usa la del sitio: si tampoco existe, se vería rota
    const delSitio = `public/imagenes/${mo.tipo[0]}T/${mo.hp}-hp.png`;
    if (!existsSync(delSitio) && variantes.some((v) => !v.foto))
      avisos.push(`${nombre}: no tiene foto 1, súbela en el panel (Potencias)`);
    motores.push({
      tipo: mo.tipo,
      hp: mo.hp,
      linea: mo.linea,
      descripcion: mo.descripcion,
      datos: {
        tipoMotor: mo.datos_tipo,
        cilindros: mo.cilindros,
        ...(mo.valvulas ? { valvulas: mo.valvulas } : {}),
        cilindrada: mo.cilindrada,
        arranque: ARRANQUE[modelos[0].arranque],
        rango: mo.rango_rpm,
        relacion: mo.relacion,
        ...(mo.aceite ? { aceite: mo.aceite } : {}),
      },
      ...(fotoTarjeta ? { foto: fotoTarjeta } : {}),
      variantes,
    });

    for (const m of modelos) {
      if (m.modelo_accesorios.length === 0) continue;
      const vistas = new Map();
      const items = [...m.modelo_accesorios].sort(porOrden).map((ma) => {
        const a = ma.accesorios;
        let clave = claveDe(a.descripcion);
        if (!a.familias)
          errores.push(
            `${mo.tipo} ${m.codigo}: "${a.descripcion}" no tiene su famiia en la tabla familias`,
          );
        const elegible = ES_ELEGIBLE.has(ma.categoria);
        if (vistas.has(clave)) {
          // Dos piezas con la misma descripción solo se aceptan si el cliente no elige entre ellas
          if (elegible || vistas.get(clave))
            errores.push(
              `${mo.tipo} ${m.codigo}: "${a.descripcion}" está repetido`,
            );
          let n = 2;
          while (vistas.has(`${clave}-${n}`)) n++;
          clave = `${clave}-${n}`;
        }
        vistas.set(clave, elegible);
        return {
          clave,
          descripcion: a.descripcion,
          categoria: ma.categoria,
          cantidad: ma.cantidad ?? "elige",
          ...(ma.grupo ? { grupo: ma.grupo } : {}),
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
      equipamiento.push({ tipo: mo.tipo, modelo: m.codigo, items });
    }
  }

  const usos = [...filasUsos]
    .sort(porOrden)
    .map((u) => ({ slug: u.slug, nombre: u.nombre }));
  if (usos.length === 0)
    errores.push("No llegó ningún rubro activo: revisa la tabla usos");

  const direcciones = new Set();
  for (const m of motores) {
    const d = `${m.tipo}/${m.hp}-hp`;
    if (direcciones.has(d))
      errores.push(`Hay dos motores con la dirección ${d} (distinta línea)`);
    direcciones.add(d);
  }

  if (motores.length === 0)
    errores.push("No llegó ningún motor: revisa la URL y la clave de Supabase");
  if (errores.length > 0) {
    throw new Error(`El catálogo tiene errores:\n- ${errores.join("\n- ")}`);
  }
  return { motores, equipamiento, usos, avisos };
}

async function principal() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    );
  }

  const supabase = createClient(url, clave, {
    auth: { persistSession: false },
  });

  const { data: version, error: errorVersion } =
    await supabase.rpc("version_catalogo");
  if (errorVersion)
    throw new Error(
      `Supabase respondió (version_catalogo): ${errorVersion.message}. ¿Ya aplicaste supabase/026_panel_publicacion.sql?`,
    );

  const { data, error } = await supabase.from("motores").select(CONSULTA);
  if (error) throw new Error(`Supabase respondió: ${error.message}`);

  const { data: filasUsos, error: errorUsos } = await supabase
    .from("usos")
    .select("slug, nombre, orden")
    .eq("activo", true);
  if (errorUsos)
    throw new Error(`Supabase respondió (usos): ${errorUsos.message}`);

  const { motores, equipamiento, usos, avisos } = armarCatalogo(
    data,
    filasUsos,
  );
  await writeFile(
    SALIDA,
    JSON.stringify({ motores, equipamiento, usos }, null, 2) + "\n",
    "utf8",
  );

  await writeFile(
    SALIDA_VERSION,
    JSON.stringify({ version, generado: new Date().toISOString() }) + "\n",
    "utf8",
  );

  const modelos = motores.reduce((n, m) => n + m.variantes.length, 0);
  console.log(
    `Catálogo: ${motores.length} motores, ${modelos} modelos, ${equipamiento.length} con equipamiento -> ${SALIDA}`,
  );
  avisos.forEach((a) => console.warn("Aviso:", a));
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  principal().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}