import HojaCotizacion from "./HojaCotizacion";
import { MARGEN, TITULO } from "./clases";
import Punto from "./Punto";

const PASOS = [
  {
    titulo: "Elige tu motor",
    texto: "Por actividad o por potencia. Comparas los modelos y sus medidas.",
  },
  {
    titulo: "Arma tu equipo",
    texto:
      "Ves qué viene incluido, qué necesita tu motor y qué medidas eliges tú.",
  },
  {
    titulo: "Recibe tu cotización",
    texto:
      "Dejas tus datos y ves el PDF con precios. Un asesor te acompaña desde ahí.",
  },
];

export default function Pasos() {
  return (
    <section
      data-etapa="2"
      aria-labelledby="titulo-pasos"
      className={`pasos relative pt-5 pb-[230px] md:pt-[110px] md:pb-[130px] ${MARGEN}`}
    >
      <Punto
        escala={0.44}
        className="top-[100px] left-[86%] md:top-[170px] md:left-[89%]"
      />
      <div className="flex flex-col md:grid md:grid-cols-[310px_minmax(0,1fr)] md:gap-9 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[440px_minmax(0,1fr)] xl:gap-[72px]">
        <div className="pasos-fijo contents md:sticky md:block md:self-start md:pb-[34px]">
          <h2 id="titulo-pasos" className={TITULO}>
            Tu cotización en 3&nbsp;pasos
          </h2>
          <HojaCotizacion />
        </div>
        <ol className="order-1 mt-[104px] grid gap-10 md:order-none md:mt-0 md:block md:pb-[230px]">
          {PASOS.map((p, i) => (
            <li
              key={p.titulo}
              className="grid min-h-[120px] grid-cols-[64px_1fr] items-center gap-5 md:min-h-[310px] md:grid-cols-[minmax(0,1fr)_124px] md:gap-0 lg:grid-cols-[minmax(0,1fr)_150px] xl:grid-cols-[minmax(0,1fr)_190px]"
            >
              <span
                aria-hidden="true"
                data-boya
                data-punto="0.42"
                className="boya md:col-start-2"
              >
                {i + 1}
              </span>
              <div className="md:col-start-1 md:row-start-1 md:mr-3 lg:mr-5 xl:mr-9 xl:w-[342px] xl:justify-self-end">
                <h3 className="text-2xl leading-[1.15] font-bold tracking-[-0.02em] md:text-[30px]">
                  {p.titulo}
                </h3>
                <p className="mt-2 max-w-[19em] text-[17px] leading-[1.55] text-pretty text-[#DDEBF0] md:text-lg">
                  {p.texto}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <Punto
        escala={0.5}
        className="top-[calc(100%-130px)] left-[70%] md:top-[calc(100%-210px)]"
      />
    </section>
  );
}