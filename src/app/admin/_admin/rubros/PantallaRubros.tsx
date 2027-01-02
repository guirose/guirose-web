"use client";

import { useState } from "react";
import Image from "next/image";
import { ACTIVIDADES } from "@/contenido/actividades";
import { mensajeDe } from "@/panel/acceso";
import type { Aviso } from "@/panel/loteModelos";
import { cambiarRubroActivo, type FilaRubro } from "@/panel/rubros";
import { useRubros } from "@/panel/useRubros";
import DialogoConfirmar from "../DialogoConfirmar";
import { AvisoResultado } from "../modelos/BarraLote";
import { BOTON_SECUNDARIO } from "../precios/clases";
import Interruptor from "./Interruptor";

const DEMORA = "El cambio sale en la web en 5 a 15 minutos.";

const COLUMNAS =
  "md:grid md:grid-cols-[minmax(200px,1.2fr)_minmax(170px,1fr)_minmax(230px,1.1fr)] md:items-center md:gap-5";

const cuantos = (n: number) => `${n} ${n === 1 ? "modelo" : "modelos"}`;

// Qué pasa en la web al encender o apagar un rubro
function preguntaDe(r: FilaRubro) {
  if (r.activo)
    return {
      titulo: `¿Apagar ${r.nombre}?`,
      boton: "Apagar",
      puntos: [
        "En la portada, su tarjeta vuelve a decir «Te atiende un asesor».",
        ...(r.soloAqui > 0
          ? [
              `${cuantos(r.soloAqui)} ${r.soloAqui === 1 ? "dejará" : "dejarán"} de verse en el catálogo, porque solo se ofrecen en este rubro.`,
            ]
          : []),
        "Las cotizaciones que ya se hicieron no cambian.",
      ],
    };
  return {
    titulo: `¿Activar ${r.nombre}?`,
    boton: "Activar",
    puntos: [
      "En la portada, su tarjeta dirá «Cotiza en la web».",
      r.enLaWeb === r.modelos
        ? `El catálogo mostrará sus ${cuantos(r.modelos)}.`
        : `El catálogo mostrará solo los modelos que ya están en la web: hoy ${r.enLaWeb} de ${r.modelos}.`,
    ],
  };
}

export default function PantallaRubros() {
  const { carga, recargar, refrescar } = useRubros();
  const [pregunta, setPregunta] = useState<FilaRubro | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  async function cambiar(r: FilaRubro) {
    setOcupado(true);
    setAviso(null);
    try {
      const resultado = await cambiarRubroActivo(r, !r.activo);
      const actualizo = await refrescar();
      const lineas =
        resultado === "conflicto"
          ? [
              "Otra persona cambió este rubro antes que tú, así que no se guardó nada. Revisa y vuelve a intentar.",
            ]
          : [
              `${r.nombre} ${r.activo ? "quedó apagado" : "ya está activo"}. ${DEMORA}`,
            ];
      if (!actualizo)
        lineas.push(
          "No se pudo actualizar la pantalla. Recarga la página para verla al día.",
        );
      setAviso({
        tipo: resultado === "guardado" && actualizo ? "ok" : "aviso",
        lineas,
      });
    } catch (error) {
      setAviso({ tipo: "aviso", lineas: [mensajeDe(error)] });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex max-w-2xl flex-col gap-2">
        <h1 className="text-3xl leading-tight font-bold">Rubros</h1>
        <p className="text-guirose-texto">
          Para qué usan el motor los clientes. Los que actives se cotizan en la
          web; en los demás, la portada los envía a un asesor.
        </p>
      </header>

      {aviso && (
        <AvisoResultado aviso={aviso} alCerrar={() => setAviso(null)} />
      )}

      {carga.paso === "cargando" && (
        <p role="status" className="text-guirose-texto">
          Cargando rubros…
        </p>
      )}

      {carga.paso === "error" && (
        <div role="alert" className="flex max-w-xl flex-col items-start gap-3">
          <p className="font-semibold text-[#B3261E]">{carga.mensaje}</p>
          <button type="button" onClick={recargar} className={BOTON_SECUNDARIO}>
            Reintentar
          </button>
        </div>
      )}

      {carga.paso === "listo" && (
        <div className="md:overflow-hidden md:rounded-2xl md:border md:border-guirose-espuma-fuerte md:bg-white">
          <div
            aria-hidden="true"
            className={`hidden bg-[#F4F8FC] px-[22px] py-3 text-[13px] font-semibold text-[#3D4F63] ${COLUMNAS}`}
          >
            <span>Rubro</span>
            <span>Modelos</span>
            <span>Se cotiza en la web</span>
          </div>
          <ul className="flex flex-col gap-3 md:gap-0">
            {carga.filas.map((r) => (
              <Fila
                key={r.id}
                r={r}
                unico={
                  r.activo && carga.filas.filter((f) => f.activo).length === 1
                }
                ocupado={ocupado}
                alTocar={() => setPregunta(r)}
              />
            ))}
          </ul>
        </div>
      )}

      {pregunta && (
        <DialogoConfirmar
          {...preguntaDe(pregunta)}
          texto={DEMORA}
          alCerrar={() => setPregunta(null)}
          alConfirmar={() => cambiar(pregunta)}
        />
      )}
    </div>
  );
}

type PropsFila = {
  r: FilaRubro;
  unico: boolean; // es el único encendido
  ocupado: boolean;
  alTocar: () => void;
};

function Fila({ r, unico, ocupado, alTocar }: PropsFila) {
  const foto = ACTIVIDADES.find((a) => a.slug === r.slug)?.foto;
  const vacio = !r.activo && r.enLaWeb === 0;
  const nota = unico
    ? "Es el único activo: no se puede apagar"
    : vacio
      ? "Primero muestra en la web uno de sus modelos"
      : r.activo
        ? "Activo"
        : "Apagado";

  return (
    <li
      className={`flex flex-col gap-3.5 rounded-[14px] border border-guirose-espuma-fuerte bg-white p-4 md:rounded-none md:border-0 md:border-t md:border-[#EDF3F9] md:px-[22px] md:py-[18px] ${COLUMNAS}`}
    >
      <div className="flex items-center gap-3.5">
        {foto && (
          <Image
            src={foto}
            alt=""
            width={52}
            height={52}
            className="size-[52px] shrink-0 rounded-full object-cover"
          />
        )}
        <h2 className="text-[16px] leading-snug font-semibold">{r.nombre}</h2>
      </div>

      <div>
        <p className="text-[15px] font-semibold">{cuantos(r.modelos)}</p>
        <p className="text-[13px] text-[#4B5D70]">
          {r.enLaWeb === r.modelos
            ? "Todos en la web"
            : `${r.enLaWeb} en la web, ${r.modelos - r.enLaWeb} por completar`}
        </p>
      </div>

      <div className="flex items-center gap-3 border-t border-[#EDF3F9] pt-3.5 md:border-0 md:pt-0">
        <Interruptor
          activo={r.activo}
          etiqueta={`Cotizar ${r.nombre} en la web`}
          disabled={ocupado || unico || vacio}
          alTocar={alTocar}
        />
        <span className="text-[13px] leading-snug text-[#4B5D70]">{nota}</span>
      </div>
    </li>
  );
}