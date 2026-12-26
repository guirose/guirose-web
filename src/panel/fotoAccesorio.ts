import { ErrorPanel } from "./acceso";
import {
  cambiarFoto,
  type FilaAccesorio,
  type ResultadoGuardado,
} from "./accesorios";
import { prepararFoto, subirCopia } from "./fotosPotencia";

export const prepararFotoAccesorio = (archivo: File): Promise<Blob> =>
  prepararFoto(archivo, "motor");

// Al editar: revisa la foto, la sube y la guarda en el accesorio
export async function subirFotoAccesorio(
  fila: FilaAccesorio,
  archivo: File,
): Promise<ResultadoGuardado> {
  const copia = await prepararFotoAccesorio(archivo);
  const ruta = await subirCopia(`accesorios/accesorio-${fila.id}`, copia);
  return cambiarFoto(fila.id, ruta, fila.actualizadoEn);
}

// Al crear: la foto ya se revisó al elegirla y el accesorio acaba de recibir su número
export async function ponerFotoAlNuevo(id: number, copia: Blob): Promise<void> {
  const ruta = await subirCopia(`accesorios/accesorio-${id}`, copia);
  if ((await cambiarFoto(id, ruta)) === "conflicto")
    throw new ErrorPanel("La foto no se pudo guardar.");
}

export function quitarFotoAccesorio(
  fila: FilaAccesorio,
): Promise<ResultadoGuardado> {
  return cambiarFoto(fila.id, null, fila.actualizadoEn);
}