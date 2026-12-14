import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLAVE_PUBLICABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

let cliente: SupabaseClient | null = null;

export function clientePanel(): SupabaseClient | null {
  if (!URL_SUPABASE || !CLAVE_PUBLICABLE) return null;
  cliente ??= createClient(URL_SUPABASE, CLAVE_PUBLICABLE, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: "guirose-panel",
    },
  });
  return cliente;
}