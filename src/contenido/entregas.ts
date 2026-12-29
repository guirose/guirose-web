export type Entrega = {
  foto: string;
  titulo: string;
  lugar?: string;
  alt: string;
};

const foto = (nombre: string) => `/imagenes/entregas/${nombre}.webp`;

export const ENTREGAS: Entrega[] = [
  {
    foto: foto("mercury-2-tiempos"),
    titulo: "Mercury 2 tiempos",
    alt: "Un cliente y un asesor de GUIROSE en un bote en el puerto, junto a un motor Mercury de 2 tiempos",
  },
  {
    foto: foto("mercury-seapro-150-hp"),
    titulo: "Mercury SeaPro 150 HP",
    alt: "Un cliente apoya la mano en su motor Mercury SeaPro, delante de un panel de GUIROSE y Mercury",
  },
  {
    foto: foto("mercury-150-hp"),
    titulo: "Mercury SeaPro 150 HP",
    alt: "Un cliente y un asesor de GUIROSE junto a un motor Mercury 150 HP en un taller",
  },
  {
    foto: foto("mercury-200-hp"),
    titulo: "Mercury SeaPro 200 HP",
    alt: "Un grupo de personas alrededor de un motor Mercury 200 HP",
  },
  {
    foto: foto("mercury-75-hp"),
    titulo: "Mercury SeaPro 75 HP",
    alt: "Un cliente y un asesor de GUIROSE a los lados de un motor Mercury 75 HP",
  },
];