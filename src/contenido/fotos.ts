export function fotoStorage(ruta?: string | null): string | undefined {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!ruta || !base) return undefined;
  return `${base}/storage/v1/object/public/catalogo/${ruta}`;
}
