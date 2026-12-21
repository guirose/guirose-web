import type { ReactNode } from "react";
import { CheckCircleIcon, CircleIcon } from "@phosphor-icons/react/ssr";
import type { PasoLista } from "@/panel/modelo";
import { CAMPO } from "../precios/clases";

export function Tarjeta({
  titulo,
  ayuda,
  children,
}: {
  titulo: string;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-[14px] border border-guirose-espuma-fuerte bg-white p-5">
      <header className="flex flex-col gap-1">
        <h2 className="text-[18px] leading-tight font-bold">{titulo}</h2>
        {ayuda && (
          <p className="text-[14px] leading-snug text-[#4B5D70]">{ayuda}</p>
        )}
      </header>
      {children}
    </section>
  );
}

export function Campo({
  id,
  etiqueta,
  ayuda,
  error,
  children,
}: {
  id: string;
  etiqueta: string;
  ayuda?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] font-semibold">
        {etiqueta}
      </label>
      {children}
      {ayuda && !error && (
        <p
          id={`${id}-ayuda`}
          className="text-[13px] leading-snug text-[#4B5D70]"
        >
          {ayuda}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-[13px] leading-snug font-semibold text-[#B42318]"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export function CampoTexto({
  id,
  valor,
  alCambiar,
  alPerderFoco,
  error,
  ...resto
}: {
  id: string;
  valor: string;
  alCambiar: (valor: string) => void;
  alPerderFoco?: () => void;
  error?: string;
} & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "id" | "value" | "onChange"
>) {
  return (
    <input
      id={id}
      value={valor}
      onChange={(e) => alCambiar(e.target.value)}
      onBlur={alPerderFoco}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : `${id}-ayuda`}
      className={CAMPO}
      {...resto}
    />
  );
}

export function Opciones<T extends string>({
  nombre,
  etiqueta,
  valor,
  opciones,
  alCambiar,
}: {
  nombre: string;
  etiqueta: string;
  valor: T;
  opciones: { clave: T; texto: string }[];
  alCambiar: (valor: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={etiqueta}
      className="flex flex-wrap gap-2"
    >
      {opciones.map((o) => {
        const elegida = o.clave === valor;
        return (
          <label
            key={o.clave}
            className={`inline-flex min-h-11 cursor-pointer touch-manipulation select-none items-center rounded-[10px] border px-3.5 text-[14px] font-semibold transition-colors duration-150 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-guirose-azul ${
              elegida
                ? "border-guirose-accion bg-guirose-espuma text-guirose-accion"
                : "border-[#B9D3EE] bg-white text-guirose-marino hover:bg-guirose-espuma"
            }`}
          >
            <input
              type="radio"
              name={nombre}
              value={o.clave}
              checked={elegida}
              onChange={() => alCambiar(o.clave)}
              className="sr-only"
            />
            {o.texto}
          </label>
        );
      })}
    </div>
  );
}

export function CasillaTexto({
  id,
  marcada,
  alCambiar,
  texto,
}: {
  id: string;
  marcada: boolean;
  alCambiar: (marcada: boolean) => void;
  texto: string;
}) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]"
    >
      <input
        id={id}
        type="checkbox"
        checked={marcada}
        onChange={(e) => alCambiar(e.target.checked)}
        className="h-5 w-5 shrink-0 cursor-pointer accent-guirose-accion focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-guirose-azul"
      />
      {texto}
    </label>
  );
}

export function ListaParaLaWeb({ pasos }: { pasos: PasoLista[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {pasos.map((p) => (
        <li
          key={p.texto}
          className="flex items-start gap-2.5 text-[14px] leading-snug"
        >
          {p.hecho ? (
            <CheckCircleIcon
              aria-hidden="true"
              weight="fill"
              className="mt-0.5 h-5 w-5 shrink-0 text-[#0F6B40]"
            />
          ) : (
            <CircleIcon
              aria-hidden="true"
              className="mt-0.5 h-5 w-5 shrink-0 text-[#8FA8C2]"
            />
          )}
          <span className={p.hecho ? "text-guirose-texto" : "font-semibold"}>
            {p.texto}
            <span className="sr-only">{p.hecho ? " - listo" : " - falta"}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}