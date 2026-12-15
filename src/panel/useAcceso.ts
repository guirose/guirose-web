import { useEffect, useRef, useState } from "react";
import {
  cerrarSesion,
  confirmarCodigo,
  empezarRegistro,
  evaluarSesion,
  iniciarSesion,
  mensajeDe,
  type Estado,
  type Registro,
} from "./acceso";

export function useAcceso() {
  const [estado, setEstado] = useState<Estado>({ paso: "cargando" });
  const [registro, setRegistro] = useState<Registro | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const pidiendoRegistro = useRef(false);

  // Al abrir la página: ¿ya había una sesión guardada?
  useEffect(() => {
    evaluarSesion()
      .then(setEstado)
      .catch((e) => setEstado({ paso: "entrar", aviso: mensajeDe(e) }));
  }, []);

  // Si toca vincular la app, se pide el código QR (una sola vez)
  useEffect(() => {
    if (estado.paso !== "registrar" || registro || pidiendoRegistro.current)
      return;
    pidiendoRegistro.current = true;
    empezarRegistro()
      .then(setRegistro)
      .catch((e) => setError(mensajeDe(e)))
      .finally(() => {
        pidiendoRegistro.current = false;
      });
  }, [estado.paso, registro]);

  // Ejecuta una acción mostrando "ocupado" y capturando el error
  async function ejecutar(accion: () => Promise<void>) {
    setOcupado(true);
    setError("");
    try {
      await accion();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  return {
    estado,
    registro,
    error,
    ocupado,
    entrar: (correo: string, clave: string) =>
      ejecutar(async () => setEstado(await iniciarSesion(correo, clave))),
    confirmar: (codigo: string) =>
      ejecutar(async () =>
        setEstado(await confirmarCodigo(codigo, registro?.factorId)),
      ),
    salir: () =>
      ejecutar(async () => {
        await cerrarSesion();
        setRegistro(null);
        setEstado({ paso: "entrar" });
      }),
    // Avisa por qué se cerró la sesión
    cerrarPorInactividad: () =>
      ejecutar(async () => {
        await cerrarSesion();
        setRegistro(null);
        setEstado({
          paso: "entrar",
          aviso: "Tu sesión se cerró por inactividad. Vuelve a entrar para seguir"
        });
      }),
  };
}