import { USOS } from "./usos";

export type Actividad = {
  slug: string; // el mismo del rubro en el panel
  nombre: string;
  para: string;
  foto: string;
  alt: string;
  activa: boolean; // si su rubro está activo, se cotiza en la web
};

const foto = (slug: string) => `/imagenes/portada/${slug}.webp`;

const LISTA = [
  {
    slug: "pesca-artesanal",
    nombre: "Pesca artesanal",
    para: "pesca",
    alt: "Pescador en su bote con un motor Mercury",
  },
  {
    slug: "recreativo",
    nombre: "Recreativo",
    para: "uso recreativo",
    alt: "Pescador deportivo en un bote con motor Mercury",
  },
  {
    slug: "turismo",
    nombre: "Turismo",
    para: "turismo",
    alt: "Lancha de turismo con dos motores Mercury",
  },
  {
    slug: "transporte-fluvial",
    nombre: "Transporte fluvial",
    para: "transporte fluvial",
    alt: "Bote en un río con motor Mercury",
  },
];

export const ACTIVIDADES: Actividad[] = LISTA.map((a) => {
  const rubro = USOS.find((u) => u.slug === a.slug);
  return {
    ...a,
    nombre: rubro?.nombre ?? a.nombre,
    foto: foto(a.slug),
    activa: rubro !== undefined,
  };
});

export const ACTIVAS = ACTIVIDADES.filter((a) => a.activa);

// Las actividades en las que se ofrece un modelo o un motor
export const actividadesDe = (usos: string[]): Actividad[] =>
  ACTIVAS.filter((a) => usos.includes(a.slug));