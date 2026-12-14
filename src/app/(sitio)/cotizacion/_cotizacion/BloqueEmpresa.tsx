"use client";

import { BuildingsIcon, CaretDownIcon } from "@phosphor-icons/react/ssr";
import {
  formatearCelular,
  soloDigitos,
  type Campo,
  type DatosCliente,
  type Errores,
} from "@/cotizacion/datosCliente";
import {
  distritosDe,
  provinciasDe,
  type Departamento,
} from "@/cotizacion/ubigeo";
import MensajeError from "./MensajeError";
import { ayuda, caja, cajaCompuesta, etiqueta, opcional } from "./estilos";

type Opcion = { codigo: string; nombre: string };

// lista desplegable de ubicacion
function Lista({
  nombre,
  valor,
  opciones,
  textoVacio,
  deshabilitada,
  invalida,
  descrita,
  refCampo,
  alCambiar,
}: {
  nombre: string;
  valor: string;
  opciones: Opcion[];
  textoVacio: string;
  deshabilitada: boolean;
  invalida: boolean;
  descrita?: string;
  refCampo?: (el: HTMLSelectElement | null) => void;
  alCambiar: (codigo: string) => void;
}) {
  return (
    <div className="relative">
      <select
        ref={refCampo}
        aria-label={nombre}
        aria-invalid={invalida}
        aria-describedby={descrita}
        disabled={deshabilitada}
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        className={`${caja(invalida ? "error" : undefined)} cursor-pointer appearance-none pr-11 disabled:cursor-not-allowed`}
      >
        <option value="">{textoVacio}</option>
        {opciones.map((o) => (
          <option key={o.codigo} value={o.codigo}>
            {o.nombre}
          </option>
        ))}
      </select>
      <CaretDownIcon
        aria-hidden="true"
        weight="bold"
        className="pointer-events-none absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2 text-guirose-marino"
      />
    </div>
  );
}

type Props = {
  datos: DatosCliente;
  errores: Errores;
  cambiar: <K extends Campo>(campo: K, valor: DatosCliente[K]) => void;
  describir: (campo: Campo, conAyuda?: boolean) => string | undefined;
  registrar: (campo: Campo) => (el: HTMLElement | null) => void;
  ubigeo: Departamento[] | null;
  falloUbigeo: boolean;
};

export default function BloqueEmpresa({
  datos,
  errores,
  cambiar,
  describir,
  registrar,
  ubigeo,
  falloUbigeo,
}: Props) {
  const provincias = ubigeo ? provinciasDe(ubigeo, datos.departamento) : [];
  const distritos = ubigeo ? distritosDe(ubigeo, datos.provincia) : [];
  const sinLista = ubigeo === null;

  const aviso = falloUbigeo ? "No se pudo cargar" : "Cargando...";

  return (
    <div
      id="bloque-empresa"
      role="group"
      aria-labelledby="titulo-empresa"
      className="rounded-2xl border-[1.5px] border-guirose-espuma-fuerte bg-[#F5FAFF] p-5 sm:col-span-2 sm:p-6"
    >
      <div className="flex items-center gap-3">
        <BuildingsIcon
          aria-hidden="true"
          className="h-7 w-7 shrink-0 text-guirose-accion"
        />
        <div>
          <h3
            id="titulo-empresa"
            className="text-xl leading-tight font-bold text-guirose-marino"
          >
            Datos de la empresa
          </h3>
          <p className="mt-0.5 text-[15px] leading-snug text-guirose-texto">
            Con ellos preparamos la cotización y la factura.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
        {/* RUC */}
        <div>
          <label htmlFor="empresa-ruc" className={etiqueta}>
            RUC de la empresa
          </label>
          <input
            id="empresa-ruc"
            ref={registrar("empresaRuc")}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="next"
            placeholder="11 dígitos"
            maxLength={11}
            value={datos.empresaRuc}
            onChange={(e) => cambiar("empresaRuc", soloDigitos(e.target.value))}
            aria-invalid={Boolean(errores.empresaRuc)}
            aria-describedby={describir("empresaRuc")}
            className={caja(errores.empresaRuc)}
          />
          <MensajeError id="error-empresaRuc" texto={errores.empresaRuc} />
        </div>

        {/* razón social */}
        <div>
          <label htmlFor="empresa-razon" className={etiqueta}>
            Razón social
          </label>
          <input
            id="empresa-razon"
            ref={registrar("empresaRazonSocial")}
            type="text"
            autoComplete="organization"
            enterKeyHint="next"
            maxLength={150}
            placeholder="Como figura en tu ficha RUC"
            value={datos.empresaRazonSocial}
            onChange={(e) => cambiar("empresaRazonSocial", e.target.value)}
            aria-invalid={Boolean(errores.empresaRazonSocial)}
            aria-describedby={describir("empresaRazonSocial")}
            className={caja(errores.empresaRazonSocial)}
          />
          <MensajeError
            id="error-empresaRazonSocial"
            texto={errores.empresaRazonSocial}
          />
        </div>

        {/* telefono de la empresa */}
        <div>
          <label htmlFor="empresa-telefono" className={etiqueta}>
            Teléfono de la empresa<span className={opcional}>(opcional)</span>
          </label>
          <div className={cajaCompuesta(errores.empresaTelefono)}>
            <span className="flex items-center border-r-[1.5px] border-[#D9E3EE] bg-[#F5FAFF] px-4 text-[17px] font-semibold text-guirose-marino">
              +51
            </span>
            <input
              id="empresa-telefono"
              ref={registrar("empresaTelefono")}
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="next"
              placeholder="987 654 321"
              maxLength={11}
              value={datos.empresaTelefono}
              onChange={(e) =>
                cambiar("empresaTelefono", formatearCelular(e.target.value))
              }
              aria-invalid={Boolean(errores.empresaTelefono)}
              aria-describedby={describir("empresaTelefono", true)}
              className="min-w-0 flex-1 bg-transparent px-4 text-[17px] text-guirose-marino outline-none placeholder:text-[#6B8299]"
            />
          </div>
          <p id="ayuda-empresaTelefono" className={ayuda}>
            Celular o fijo. Si es fijo, incluye el código de tu ciudad (ej. 054 123 456).
          </p>
          <MensajeError
            id="error-empresaTelefono"
            texto={errores.empresaTelefono}
          />
        </div>

        {/* direccion */}
        <div>
          <label htmlFor="empresa-direccion" className={etiqueta}>
            Dirección<span className={opcional}>(opcional)</span>
          </label>
          <input
            id="empresa-direccion"
            ref={registrar("empresaDireccion")}
            type="text"
            autoComplete="street-address"
            enterKeyHint="next"
            maxLength={200}
            placeholder="Calle, número, oficina"
            value={datos.empresaDireccion}
            onChange={(e) => cambiar("empresaDireccion", e.target.value)}
            className={caja()}
          />
        </div>

        {/* ubicación: departamento, provincia y distrito */}
        <fieldset className="min-w-0 sm:col-span-2">
          <legend className={etiqueta}>
            Ubicación<span className={opcional}>(opcional)</span>
          </legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-5">
            <Lista
              nombre="Departamento"
              valor={datos.departamento}
              opciones={ubigeo ?? []}
              textoVacio={sinLista ? aviso : "Departamento"}
              deshabilitada={sinLista}
              invalida={Boolean(errores.departamento)}
              descrita={describir("departamento", true)}
              refCampo={registrar("departamento")}
              alCambiar={(codigo) => {
                cambiar("departamento", codigo);
                cambiar("provincia", "");
                cambiar("distrito", "");
              }}
            />
            <Lista
              nombre="Provincia"
              valor={datos.provincia}
              opciones={provincias}
              textoVacio="Provincia"
              deshabilitada={sinLista || !datos.departamento}
              invalida={Boolean(errores.departamento)}
              alCambiar={(codigo) => {
                cambiar("provincia", codigo);
                cambiar("distrito", "");
              }}
            />
            <Lista
              nombre="Distrito"
              valor={datos.distrito}
              opciones={distritos}
              textoVacio="Distrito"
              deshabilitada={sinLista || !datos.provincia}
              invalida={Boolean(errores.departamento)}
              alCambiar={(codigo) => cambiar("distrito", codigo)}
            />
          </div>
          <p id="ayuda-departamento" className={ayuda}>
            Elige primero el departamento, luego aparecen sus provincias y
            distritos.
          </p>
          <MensajeError id="error-departamento" texto={errores.departamento} />
        </fieldset>
      </div>
    </div>
  );
}