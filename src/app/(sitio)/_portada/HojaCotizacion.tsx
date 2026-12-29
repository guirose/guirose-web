import Image from "next/image";
import { FileTextIcon } from "@phosphor-icons/react/ssr";

const FILAS = [
  "Hélice de aluminio",
  "Cable de aceleración y cambios",
  "Arnés de control",
  "Batería",
];

export default function HojaCotizacion() {
  return (
    <div
      data-hoja
      role="img"
      aria-label="Ejemplo de la cotización en PDF, con el motor, sus accesorios y el total"
      className="hoja order-2 mt-[52px] md:order-none"
    >
      <div className="flex items-center justify-between gap-4 border-b-2 border-guirose-marino pb-4">
        <Image src="/imagenes/logo-pdf.png" alt="" width={92} height={40} />
        <span className="text-[15px] font-semibold">Cotización</span>
      </div>
      <div className="hoja-motor">
        <Image
          src="/imagenes/4T/115-hp.png"
          alt=""
          width={120}
          height={130}
          className="object-contain"
        />
        <p>
          <b className="block text-[19px] leading-[1.3]">SeaPro 115 HP</b>
          <span className="text-[15px] text-[#50667C]">
            Mercury, 4 tiempos, control remoto
          </span>
        </p>
      </div>
      <ul>
        {FILAS.map((f) => (
          <li key={f} className="hoja-fila">
            <span>{f}</span>
            <i />
          </li>
        ))}
      </ul>
      <p className="hoja-total">
        <span>Total</span>
        <i />
      </p>
      <p className="hoja-lista">
        <FileTextIcon aria-hidden="true" className="h-[22px] w-[22px]" />
        Tu cotización está lista
      </p>
    </div>
  );
}