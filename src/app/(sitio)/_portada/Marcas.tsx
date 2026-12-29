import Image from "next/image";
import bosch from "@/recursos/marcas/bosch.webp";
import mercury from "@/recursos/marcas/mercury.webp";
import moeller from "@/recursos/marcas/moeller.webp";
import quicksilver from "@/recursos/marcas/quicksilver.webp";
import suzuki from "@/recursos/marcas/suzuki.webp";
import "./marcas.css";

const MARCAS = [
  { nombre: "Mercury", logo: mercury, ancho: 208 },
  { nombre: "Quicksilver", logo: quicksilver, ancho: 208 },
  { nombre: "Bosch", logo: bosch, ancho: 190 },
  { nombre: "Suzuki Genuine Parts", logo: suzuki, ancho: 176 },
  { nombre: "Moeller", logo: moeller, ancho: 172 },
];

const EN_COMPUTADORA = 5;
const EN_CELULAR = MARCAS.length >= 8 ? 3 : 2;

function enLaUltimaFila(lugar: number, cuantas: number, porFila: number) {
  const enLaUltima = cuantas % porFila || porFila;
  return lugar >= cuantas - enLaUltima;
}

export default function Marcas() {
  const total = MARCAS.length;
  return (
    <div className="mt-[72px] lg:mt-[100px]">
      <h2 className="text-[27px] leading-[1.1] font-bold tracking-[-0.03em] lg:text-[40px]">
        Marcas náuticas con las que trabajamos
      </h2>
      <ul data-por-fila={EN_CELULAR} className="marcas">
        {MARCAS.map(({ nombre, logo, ancho }, i) => (
          <li
            key={nombre}
            data-agua-celular={
              enLaUltimaFila(i - 1, total - 1, EN_CELULAR) || undefined
            }
            data-agua-computadora={
              enLaUltimaFila(i, total, EN_COMPUTADORA) || undefined
            }
          >
            <div className="marca">
              <Image src={logo} alt={nombre} style={{ maxWidth: ancho }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}