type Props = {
  activo: boolean;
  etiqueta: string;
  disabled?: boolean;
  alTocar: () => void;
};

export default function Interruptor({
  activo,
  etiqueta,
  disabled = false,
  alTocar,
}: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      disabled={disabled}
      onClick={alTocar}
      className="group relative h-[30px] w-[52px] shrink-0 cursor-pointer touch-manipulation rounded-full bg-[#8A9BAD] transition-colors duration-200 ease-out before:absolute before:-inset-[7px] before:content-[''] aria-checked:bg-guirose-accion disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-guirose-azul"
    >
      <span
        aria-hidden="true"
        className="absolute top-[3px] left-[3px] size-6 rounded-full bg-white transition-transform duration-200 ease-out group-aria-checked:translate-x-[22px] motion-reduce:transition-none"
      />
    </button>
  );
}