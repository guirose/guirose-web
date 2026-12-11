import catalogo from "./catalogo.json";

// un rubro: para qué va a usar el cliente el motor
export type Uso = { slug: string; nombre: string };

// rubros activos en la base, en el orden del asesor
export const USOS: Uso[] = catalogo.usos;

// si hay un solo rubro activo no se pregunta: se usa ese
export const USO_UNICO: Uso | null = USOS.length === 1 ? USOS[0] : null;

// nombre para mostrar de un rubro guardado (si ya no está activo, devuelve su clave)
export function nombreDeUso(slug: string | undefined): string | undefined {
  if (!slug) return undefined;
  return USOS.find((u) => u.slug === slug)?.nombre ?? slug;
}
