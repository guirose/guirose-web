import type { AuthError, SupabaseClient } from "@supabase/supabase-js";
import { clientePanel } from "./supabase";

export type Rol = "admin" | "ventas";
export type Miembro = { nombre: string; rol: Rol };

// En qué pantalla está la persona. Cada "paso" es una pantalla distinta.
export type Estado =
  | { paso: "cargando" }
  | { paso: "entrar"; aviso?: string }
  | { paso: "registrar" } // primera vez: falta vincular la app autenticadora
  | { paso: "codigo" } // ya tiene la app: falta escribir el código
  | { paso: "dentro"; miembro: Miembro };

export type Registro = { factorId: string; qr: string; clave: string };

// Error con un mensaje listo para mostrarse a la persona.
export class ErrorPanel extends Error {}

export function mensajeDe(error: unknown): string {
  return error instanceof ErrorPanel
    ? error.message
    : "Algo salió mal. Inténtalo de nuevo.";
}

const DEMASIADOS_INTENTOS =
  "Hiciste demasiados intentos. Espera unos minutos y vuelve a probar.";

function requerirCliente(): SupabaseClient {
  const supabase = clientePanel();
  if (!supabase)
    throw new ErrorPanel(
      "El panel no está configurado en esta copia del sitio.",
    );
  return supabase;
}

async function leerMiembro(
  supabase: SupabaseClient,
  usuarioId: string,
): Promise<Miembro | null> {
  const { data, error } = await supabase
    .from("equipo")
    .select("nombre, rol, activo")
    .eq("user_id", usuarioId)
    .maybeSingle();
  if (error)
    throw new ErrorPanel("No se pudo comprobar tu cuenta. Revisa tu conexión.");
  if (!data || !data.activo) return null;
  return { nombre: data.nombre, rol: data.rol as Rol };
}

// Mira la sesión guardada y decide qué pantalla toca
export async function evaluarSesion(): Promise<Estado> {
  const supabase = requerirCliente();
  const { data: sesion } = await supabase.auth.getSession();
  if (!sesion.session) return { paso: "entrar" };

  const miembro = await leerMiembro(supabase, sesion.session.user.id);
  if (!miembro) {
    await supabase.auth.signOut();
    return {
      paso: "entrar",
      aviso:
        "Esta cuenta no tiene acceso al panel. Pide al administrador que la active.",
    };
  }

  const { data: nivel, error } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !nivel)
    throw new ErrorPanel(
      "No se pudo comprobar tu verificación. Inténtalo de nuevo.",
    );
  if (nivel.currentLevel === "aal2") return { paso: "dentro", miembro };
  // nextLevel "aal2" significa que ya vinculó su app y "aal1", que todavía no.
  return { paso: nivel.nextLevel === "aal2" ? "codigo" : "registrar" };
}

export async function iniciarSesion(
  correo: string,
  clave: string,
): Promise<Estado> {
  const supabase = requerirCliente();
  if (!correo.trim() || !clave)
    throw new ErrorPanel("Escribe tu correo y tu contraseña.");
  const { error } = await supabase.auth.signInWithPassword({
    email: correo.trim(),
    password: clave,
  });
  if (error) throw traducirEntrada(error);
  return evaluarSesion();
}

function traducirEntrada(error: AuthError): ErrorPanel {
  if (error.status === 429) return new ErrorPanel(DEMASIADOS_INTENTOS);
  if (error.code === "invalid_credentials")
    return new ErrorPanel("El correo o la contraseña no son correctos.");
  return new ErrorPanel("No se pudo entrar. Inténtalo de nuevo.");
}

// Prepara el código QR para vincular la app autenticadora
export async function empezarRegistro(): Promise<Registro> {
  const supabase = requerirCliente();
  // Si la persona dejó un intento a medias, se borra para empezar limpio
  const { data: lista } = await supabase.auth.mfa.listFactors();
  for (const factor of lista?.all ?? []) {
    if (factor.factor_type === "totp" && factor.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
  });
  if (error || !data) {
    if (error?.code === "mfa_totp_enroll_not_enabled") {
      throw new ErrorPanel(
        "La app autenticadora no está activada en Supabase (Authentication).",
      );
    }
    throw new ErrorPanel(
      "No se pudo preparar la app autenticadora. Recarga la página.",
    );
  }
  return { factorId: data.id, qr: data.totp.qr_code, clave: data.totp.secret };
}

// Comprueba el código de 6 números. Si es correcto, la sesión pasa a "aal2"
export async function confirmarCodigo(
  codigo: string,
  factorId?: string,
): Promise<Estado> {
  const supabase = requerirCliente();
  const limpio = codigo.replace(/\D/g, "");
  if (limpio.length !== 6)
    throw new ErrorPanel("Escribe los 6 números que muestra la app.");

  let factor = factorId;
  if (!factor) {
    const { data: lista } = await supabase.auth.mfa.listFactors();
    factor = lista?.totp[0]?.id; // "totp" solo trae los factores ya verificados
  }
  if (!factor)
    throw new ErrorPanel(
      "No hay una app vinculada a esta cuenta. Recarga la página.",
    );

  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: factor,
    code: limpio,
  });
  if (error) {
    if (error.status === 429) throw new ErrorPanel(DEMASIADOS_INTENTOS);
    throw new ErrorPanel(
      "El código no es correcto o ya venció. Prueba con el que muestra la app ahora.",
    );
  }
  return evaluarSesion();
}

export async function cerrarSesion(): Promise<void> {
  const supabase = clientePanel();
  if (supabase) await supabase.auth.signOut();
}
