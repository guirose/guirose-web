// "Batería Bosch 105A" -> "bateria bosch 105a" (sin tildes y en minúsculas, para comparar)
const normalizar = (texto: string) =>
  texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// el orden importa: la primera regla que coincide gana, por eso las más específicas van arriba
const REGLAS: [RegExp, string][] = [
  [/^cable de aceleracion.*uflex/, "cable-aceleracion-uflex"],
  [/^cable de aceleracion/, "cable-aceleracion-mercury"],
  [/^arnes de control/, "interruptor-llave"],
  [/^extension de arnes/, "extension-arnes"],
  [/^control remoto/, "control-remoto"],
  [/^base del interruptor/, "base-interruptor"],
  [/^interruptor de parada/, "interruptor-parada"],
  [/^mazo clean power/, "mazo-clean-power"],
  [/^cables de bateria/, "cables-bateria"],
  [/^bateria/, "bateria-bosch"],
  [/^protector de terminal/, "protector-terminal"],
  [/^interruptor de bateria/, "interruptor-bateria"],
  [/^bornes/, "bornes"],
  [/^tacometro smartcraft|^tacometro sc1000/, "tacometro-sc1000"],
  [/^tiny tacho/, "tiny-tacho"],
  [/^bisel negro/, "bisel-negro"],
  [/^caja de empalmes/, "caja-empalmes"],
  [/^sensor de presion/, "sensor-presion"],
  [/^kit de manguera de combustible/, "manguera-kit"],
  [/^manguera de combustible/, "manguera-combustible"],
  [/^abrazadera/, "abrazaderas"],
  [/^filtro de combustible del motor/, "filtro-combustible"],
  [/^filtro.*con sensor/, "filtro-separador-sensor"],
  [/^filtro/, "filtro-separador"],
  [/^tanque de combustible/, "tanque-combustible"],
  [/^helice/, "helice-aluminio"],
  [/^flo-torq/, "flo-torq"],
  [/^set de manguera corrugada/, "manguera-corrugada"],
  [/^set de pernos|^pernos de anclaje/, "pernos-anclaje"],
];

// nombre de la foto sin extensión, o undefined si ese accesorio no tiene foto
export function fotoDeLinea(nombre: string): string | undefined {
  const limpio = normalizar(nombre);
  return REGLAS.find(([patron]) => patron.test(limpio))?.[1];
}

// foto del motor: "4-tiempos" + "115EXLPT" -> "motor-4T-115" (undefined si no se entiende)
export function fotoDeMotor(
  tipoMotor: string | null,
  modelo: string,
): string | undefined {
  const tiempos = tipoMotor?.startsWith("4")
    ? "4T"
    : tipoMotor?.startsWith("2")
      ? "2T"
      : undefined;
  const hp = modelo.match(/^\d+/)?.[0];
  return tiempos && hp ? `motor-${tiempos}-${hp}` : undefined;
}