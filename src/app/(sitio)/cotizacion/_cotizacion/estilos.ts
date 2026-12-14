export const enlace =
  "inline-flex min-h-11 touch-manipulation select-none items-center gap-1.5 text-base font-semibold text-guirose-accion transition duration-150 ease-out hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul";

export const botonPrincipal =
  "flex min-h-14 w-full touch-manipulation select-none items-center justify-center gap-2.5 rounded-xl bg-guirose-accion px-4 py-3 text-base leading-tight font-semibold text-white transition duration-150 ease-out hover:bg-guirose-marino active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul sm:px-6 sm:text-[17px]";

export const plural = (n: number, uno: string, varios: string) =>
  `${n} ${n === 1 ? uno : varios}`;

// cajas de texto del formulario (borde rojo si tiene error)
export const caja = (error?: string) =>
  `h-14 w-full rounded-xl border-[1.5px] bg-white px-4 text-[17px] text-guirose-marino outline-none transition-colors duration-150 placeholder:text-[#6B8299] focus:border-guirose-accion focus:ring-3 focus:ring-guirose-azul/25 disabled:bg-[#F2F5F8] disabled:text-[#5F7690] ${
    error ? "border-[#C62828]" : "border-[#B9CBDD]"
  }`;

export const cajaCompuesta = (error?: string) =>
  `flex h-14 w-full items-stretch overflow-hidden rounded-xl border-[1.5px] bg-white transition-colors duration-150 focus-within:border-guirose-accion focus-within:ring-3 focus-within:ring-guirose-azul/25 ${
    error ? "border-[#C62828]" : "border-[#B9CBDD]"
  }`;

export const etiqueta =
  "mb-2 block text-[17px] leading-snug font-semibold text-guirose-marino";
export const opcional = "ml-1.5 text-[15px] font-medium text-[#4B5D70]";
export const ayuda = "mt-2 text-[15px] leading-snug text-guirose-texto";
