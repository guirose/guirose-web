import { useEffect, type RefObject } from "react";

type Parada = { elemento: HTMLElement; x: number; y: number; escala: number };

const MUESTRAS = 600;
const SUAVIDAD = 0.09; // cuánto se acerca el bote a su lugar en cada cuadro
const PASO_CELULAR_MS = 1500;

// Une los puntos de la página con una curva
function curva(paradas: Parada[], vaiven: number): string {
  let d = `M${paradas[0].x} ${paradas[0].y}`;
  for (let i = 0; i < paradas.length - 1; i++) {
    const a = paradas[i];
    const b = paradas[i + 1];
    const t = (b.y - a.y) / 2;
    const lado = Math.abs(b.x - a.x) < 8 ? (i % 2 === 1 ? vaiven : -vaiven) : 0;
    const salida = i === 0 ? -40 : 0;
    d += ` C${a.x + salida} ${a.y + t} ${b.x + lado} ${b.y - t} ${b.x} ${b.y}`;
  }
  return d;
}

// Mueve el bote por la ruta según cuánto se bajó la página
export function useRutaDelBote(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const mar = ref.current;
    if (!mar) return;
    const bote = mar.querySelector<HTMLElement>("[data-bote]");
    const linea = (nombre: string) =>
      mar.querySelector<SVGPathElement>(`[data-ruta="${nombre}"]`);
    const puntos = linea("puntos");
    const espuma = linea("espuma");
    const estela = linea("estela");
    const pasos = mar.querySelector<HTMLElement>("[data-etapa]");
    const hoja = mar.querySelector<HTMLElement>("[data-hoja]");
    if (!bote || !puntos || !espuma || !estela || !pasos || !hoja) return;

    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
    let paradas: Parada[] = [];
    let alturas: { y: number; largo: number }[] = [];
    let total = 0;
    let recorrido = 0;
    let cuadro = 0;
    let relojes: number[] = [];

    const enCelular = () => mar.offsetWidth < 760;
    const etapa = (n: number) => {
      if (pasos.dataset.etapa !== String(n)) pasos.dataset.etapa = String(n);
    };

    // 1. mide dónde están los puntos y dibuja la ruta
    function trazar() {
      if (!mar || !puntos || !espuma || !estela) return;
      const caja = mar.getBoundingClientRect();
      const ancho = mar.offsetWidth;
      const ajuste = ancho < 760 ? 0.51 : ancho < 1000 ? 0.82 : 1;
      let lado = -1;
      paradas = [...mar.querySelectorAll<HTMLElement>("[data-punto]")]
        .filter((e) => e.offsetParent !== null)
        .map((elemento) => {
          const r = elemento.getBoundingClientRect();
          let x = r.left + r.width / 2 - caja.left;
          if (elemento.hasAttribute("data-boya") && ancho >= 760) {
            x += lado * 78;
            lado = -lado;
          }
          return {
            elemento,
            x,
            y: r.top + r.height / 2 - caja.top,
            escala: Number(elemento.dataset.punto) * ajuste,
          };
        });
      if (paradas.length < 2) return;
      const d = curva(paradas, ancho < 760 ? 12 : 46);
      for (const p of [puntos, espuma, estela]) p.setAttribute("d", d);
      total = puntos.getTotalLength();
      alturas = Array.from({ length: MUESTRAS + 1 }, (_, i) => {
        const largo = (total * i) / MUESTRAS;
        return { y: puntos.getPointAtLength(largo).y, largo };
      });
    }

    // 2. pone el bote en un punto de la ruta, mirando hacia donde va
    function poner(largo: number) {
      if (!puntos || !espuma || !estela || !bote || !mar) return;
      const p = puntos.getPointAtLength(largo);
      const despues = puntos.getPointAtLength(Math.min(total, largo + 6));
      const antes = puntos.getPointAtLength(Math.max(0, largo - 6));
      const giro =
        (Math.atan2(despues.y - antes.y, despues.x - antes.x) * 180) / Math.PI +
        90;

      const siguiente = paradas.findIndex((q) => q.y > p.y);
      const b = paradas[siguiente < 0 ? paradas.length - 1 : siguiente];
      const a = paradas[Math.max(0, paradas.indexOf(b) - 1)];
      const avance =
        a === b ? 0 : Math.min(1, Math.max(0, (p.y - a.y) / (b.y - a.y || 1)));
      const escala = a.escala + (b.escala - a.escala) * avance;

      bote.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${giro}deg) scale(${escala})`;
      espuma.style.strokeDasharray = `${largo} ${total}`;
      estela.style.strokeDasharray = `${largo} ${total}`;

      const boyas = paradas.filter((q) => q.elemento.hasAttribute("data-boya"));
      boyas.forEach((q) =>
        q.elemento.toggleAttribute("data-pasada", p.y >= q.y - 60),
      );
      if (!enCelular() && !quieto.matches) {
        const pasadas = boyas.filter((q) => p.y >= q.y - 60).length;
        etapa(Math.max(0, pasadas - 1));
      }
    }

    // 3. hasta dónde tiene que llegar, según lo que se bajó
    function meta(): number {
      if (!mar) return 0;
      const arriba = mar.getBoundingClientRect().top;
      const y0 = paradas[0].y;
      const y1 = paradas[paradas.length - 1].y;
      const finDePagina =
        document.documentElement.scrollHeight -
        window.innerHeight -
        (arriba + window.scrollY);
      const recorrible = Math.max(
        1,
        Math.min(y1 - window.innerHeight * 0.55, finDePagina),
      );
      const bajado = -arriba / recorrible;
      const y = y0 + (y1 - y0) * Math.min(1, Math.max(0, bajado));
      return alturas.find((h) => h.y >= y)?.largo ?? total;
    }

    // se acerca de a pocos y se detiene al llegar: quieto no gasta batería
    function avanzar() {
      cuadro = 0;
      const falta = meta() - recorrido;
      if (Math.abs(falta) < 0.5) return;
      recorrido += falta * SUAVIDAD;
      poner(recorrido);
      cuadro = requestAnimationFrame(avanzar);
    }
    function pedirCuadro() {
      if (!quieto.matches && cuadro === 0 && paradas.length > 1)
        cuadro = requestAnimationFrame(avanzar);
    }

    function empezar() {
      trazar();
      if (paradas.length < 2) return;
      if (quieto.matches) {
        recorrido = 0;
        etapa(2);
      }
      poner(Math.min(recorrido, total));
      bote?.setAttribute("data-listo", "");
      pedirCuadro();
    }

    // en el celular la hoja se arma sola cuando se ve
    const alVerHoja = new IntersectionObserver(
      ([entrada]) => {
        if (!enCelular() || quieto.matches) return;
        relojes.forEach(clearTimeout);
        relojes = [];
        if (entrada.isIntersecting)
          relojes = [0, 1, 2].map((n) =>
            window.setTimeout(() => etapa(n), n * PASO_CELULAR_MS),
          );
        else if (entrada.boundingClientRect.top > 0) etapa(0);
      },
      { threshold: 0.35 },
    );

    const alCambiarTamano = new ResizeObserver(empezar);
    alCambiarTamano.observe(mar);
    alVerHoja.observe(hoja);
    window.addEventListener("scroll", pedirCuadro, { passive: true });
    quieto.addEventListener("change", empezar);

    return () => {
      cancelAnimationFrame(cuadro);
      relojes.forEach(clearTimeout);
      alCambiarTamano.disconnect();
      alVerHoja.disconnect();
      window.removeEventListener("scroll", pedirCuadro);
      quieto.removeEventListener("change", empezar);
    };
  }, [ref]);
}