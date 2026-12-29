import Image from "next/image";
import { EMPRESA } from "@/contenido/legal";
import { PIE } from "@/contenido/navegacion";
import logoGuirose from "@/recursos/logo-guirose-blanco.png";
import logoMercury from "@/recursos/logo-mercury-blanco.png";
import Enlace from "./Enlace";

// Pie de todas las páginas
export default function PieDePagina() {
  return (
    <footer id="contacto" className="bg-guirose-marino text-white">
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-9 px-5 pt-[60px] pb-[52px] sm:px-6 lg:grid-cols-[1.7fr_1fr_1fr_1fr_1.2fr] lg:px-[67px]">
        <div className="col-span-2 lg:col-span-1">
          <Image src={logoGuirose} alt="GUIROSE" className="h-[72px] w-auto" />
          <p className="mt-4 text-sm text-[#C7D9EA]">
            Distribuidor autorizado de
          </p>
          <Image src={logoMercury} alt="Mercury" className="mt-2 h-6 w-auto" />
          <address className="mt-6 max-w-[17rem] text-[15px] leading-relaxed text-[#E3ECF5] not-italic">
            {EMPRESA.domicilio}
            <br />
            WhatsApp {EMPRESA.whatsapp}
          </address>
        </div>
        {PIE.map((columna) => (
          <nav key={columna.titulo} aria-label={columna.titulo}>
            <h2 className="mb-1.5 text-base font-bold">{columna.titulo}</h2>
            <ul>
              {columna.enlaces.map((e) => (
                <li key={e.texto}>
                  <Enlace
                    href={e.href}
                    className="flex min-h-11 items-center text-[15px] text-[#E3ECF5] underline-offset-[6px] hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#FFC533]"
                  >
                    {e.texto}
                  </Enlace>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}