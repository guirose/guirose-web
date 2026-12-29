import { useEffect, type RefObject } from "react";

const ENTRE_FOTOS_MS = 210;
const VUELO_MS = 850;
const VUELO_CELULAR_MS = 650;

function salida(foto: HTMLElement, enCelular: boolean) {
  const lugar = foto.getBoundingClientRect();
  const orilla = foto.closest("section")?.getBoundingClientRect();
  const bote = document.querySelector("[data-bote]")?.getBoundingClientRect();
  if (enCelular || !bote || !orilla)
    return { x: window.innerWidth * 0.8, y: -30 };

  const seVe = bote.bottom < orilla.top;
  const x = seVe
    ? bote.left + bote.width / 2
    : orilla.left + orilla.width * 0.7;
  const y = seVe ? bote.bottom : orilla.top;
  return {
    x: x - (lugar.left + lugar.width / 2),
    y: y - (lugar.top + lugar.height / 2),
  };
}

function lanzar(foto: HTMLElement): Animation[] {
  foto.style.opacity = "";
  if (foto.hasAttribute("data-quieta"))
    return [foto.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 })];

  const enCelular = window.matchMedia("(max-width: 999px)").matches;
  const { x, y } = salida(foto, enCelular);
  const duracion = enCelular ? VUELO_CELULAR_MS : VUELO_MS;
  return [
    foto.animate(
      [
        {
          opacity: 0,
          transform: `translate(${x}px, ${y}px) scale(0.38)`,
          easing: "cubic-bezier(0.2, 0.75, 0.3, 1)", // sale rápido y frena
        },
        { opacity: 1, offset: 0.1 },
        {
          transform: `translate(${-x * 0.02}px, ${-y * 0.02}px) scale(1.03)`,
          offset: 0.76,
          easing: "ease-out",
        },
        { opacity: 1, transform: "none" },
      ],
      { duration: duracion },
    ),
    foto.animate([{ zIndex: 20 }, { zIndex: 20 }], { duration: duracion / 2 }),
  ];
}

export function useLanzarFotos(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!ref.current || quieto.matches) return;
    const fotos = [
      ...ref.current.querySelectorAll<HTMLElement>("[data-lanzar]"),
    ];
    const enEspera: HTMLElement[] = [];
    let vuelos: Animation[] = [];
    let reloj = 0;

    function siguiente() {
      const foto = enEspera.shift();
      if (!foto) {
        reloj = 0;
        return;
      }
      vuelos = [...vuelos, ...lanzar(foto)];
      reloj = window.setTimeout(siguiente, ENTRE_FOTOS_MS);
    }

    const alVerlas = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          const foto = e.target as HTMLElement;
          if (e.isIntersecting) enEspera.push(foto);
          else if (e.boundingClientRect.bottom < 0) foto.style.opacity = "";
          else continue;
          alVerlas.unobserve(foto);
        }
        if (reloj === 0) siguiente();
      },
      { rootMargin: "0px 0px -18% 0px", threshold: 0.15 },
    );
    for (const foto of fotos) {
      foto.style.opacity = "0";
      alVerlas.observe(foto);
    }

    return () => {
      alVerlas.disconnect();
      window.clearTimeout(reloj);
      vuelos.forEach((v) => v.cancel());
      fotos.forEach((foto) => (foto.style.opacity = ""));
    };
  }, [ref]);
}