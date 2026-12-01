export type Distrito = { codigo: string; nombre: string };
export type Provincia = { codigo: string; nombre: string; distritos: Distrito[] };
export type Departamento = { codigo: string; nombre: string; provincias: Provincia[] };

export type Ubicacion = {
  ubigeo: string;
  departamento: string;
  provincia: string;
  distrito: string;
};

export async function cargarUbigeo(): Promise<Departamento[]> {
  const modulo = await import("./ubigeo.json");
  return modulo.default as Departamento[];
}

export function provinciasDe(
  lista: Departamento[],
  codigoDepartamento: string,
): Provincia[] {
  return lista.find((d) => d.codigo === codigoDepartamento)?.provincias ?? [];
}

export function distritosDe(
  lista: Departamento[],
  codigoProvincia: string,
): Distrito[] {
  for (const departamento of lista) {
    const provincia = departamento.provincias.find(
      (p) => p.codigo === codigoProvincia,
    );
    if (provincia) return provincia.distritos;
  }
  return [];
}

// a partir del código de un distrito, devuelve el código y los tres nombres
export function ubicacionDe(
  lista: Departamento[],
  codigoDistrito: string,
): Ubicacion | undefined {
  for (const departamento of lista) {
    for (const provincia of departamento.provincias) {
      const distrito = provincia.distritos.find(
        (d) => d.codigo === codigoDistrito,
      );
      if (distrito) {
        return {
          ubigeo: distrito.codigo,
          departamento: departamento.nombre,
          provincia: provincia.nombre,
          distrito: distrito.nombre,
        };
      }
    }
  }
  return undefined;
}