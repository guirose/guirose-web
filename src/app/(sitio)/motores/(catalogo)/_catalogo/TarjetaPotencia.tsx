"use client";

import { useState } from "react";
import Image from "next/image";
import TarjetaCatalogo from "@/ui/TarjetaCatalogo";
import {
  NOTA_DOS_MANDOS,
  fotosTarjeta,
  idDe,
  type Motor,
} from "@/contenido/motores";
import { ruta } from "@/ruta";

type Props = { motor: Motor; href: string; turno: number; indice: number };

// La tarjeta de una potencia, con la foto de cada mando
export default function TarjetaPotencia({ motor, href, turno, indice }: Props) {
  const todas = fotosTarjeta(motor);
  const segunda = todas[1]?.foto;
  const [carga, setCarga] = useState<{ foto: string; bien: boolean } | null>(
    null,
  );
  const resultado = carga?.foto === segunda ? carga : null;
  const fotos =
    resultado?.bien === false
      ? [{ ...todas[0], nota: NOTA_DOS_MANDOS }]
      : todas;
  const nombre = `Mercury ${motor.linea} ${motor.hp} HP`;
  const mandos = fotos.map((f) => f.nota.toLowerCase()).join(" o ");

  return (
    <TarjetaCatalogo
      id={idDe(motor)}
      indice={indice}
      hp={motor.hp}
      linea={motor.linea}
      hrefFicha={ruta(href)}
      etiqueta={`${nombre}, ${mandos}. Ver ficha`}
      visible={resultado?.bien ? turno : 0}
      fotos={fotos.map((f, i) => ({
        nota: f.nota,
        imagen: (
          <Image
            src={f.foto}
            alt={`${nombre}, ${f.nota.toLowerCase()}`}
            fill
            sizes="(min-width: 1280px) 230px, 45vw"
            onLoad={
              i === 1 ? () => setCarga({ foto: f.foto, bien: true }) : undefined
            }
            onError={
              i === 1
                ? () => setCarga({ foto: f.foto, bien: false })
                : undefined
            }
            className="object-contain"
          />
        ),
      }))}
    />
  );
}