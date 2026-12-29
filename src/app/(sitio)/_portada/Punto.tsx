type Props = {
  escala: number; // tamaño del bote al pasar por aquí
  className: string;
};

// Un punto invisible por donde pasa el bote
export default function Punto({ escala, className }: Props) {
  return (
    <i
      aria-hidden="true"
      data-punto={escala}
      className={`absolute h-px w-px ${className}`}
    />
  );
}