import { buscarVariante, type TipoMotor } from "@/contenido/motores";
import { useActividad } from "@/contenido/useActividad";
import { useCotizacion } from "./useCotizacion";

export function useUsoDelModelo(tipo: TipoMotor, modelo: string) {
  const elegida = useActividad();
  const { seleccion, listo } = useCotizacion();

  const usos = buscarVariante(tipo, modelo)?.variante.usos ?? [];
  const cotizado =
    seleccion?.tipo === tipo && seleccion.modelo === modelo
      ? seleccion.uso
      : undefined;
  const uso =
    usos.length === 1
      ? usos[0]
      : (usos.find((u) => u === elegida) ?? usos.find((u) => u === cotizado));

  return { uso, falta: listo && usos.length > 1 && !uso };
}