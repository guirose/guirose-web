"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeftIcon,
  CaretDownIcon,
  FilePdfIcon,
  HeadsetIcon,
  ShieldCheckIcon,
  TruckIcon,
  WhatsappLogoIcon,
} from "@phosphor-icons/react/ssr";
import { WHATSAPP_ASESOR } from "@/contenido/contacto";
import { useEquipoVivo } from "@/contenido/useEquipoVivo";
import {
  DOCUMENTOS,
  ORDEN,
  datosVacios,
  formatearCelular,
  sugerirCorreo,
  validar,
  type Campo,
  type DatosCliente,
  type TipoDocumento,
} from "@/cotizacion/datosCliente";
import { guardarEnvio } from "@/cotizacion/envio";
import { guardarCotizacion } from "@/cotizacion/guardar";
import { armarMensaje, enlaceWhatsApp } from "@/cotizacion/mensaje";
import { leerModo, type Modo } from "@/cotizacion/modo";
import { resolverCotizacion } from "@/cotizacion/resolver";
import { seleccionVigente } from "@/cotizacion/seleccion";
import {
  cargarUbigeo,
  ubicacionDe,
  type Departamento,
} from "@/cotizacion/ubigeo";
import { useCotizacion } from "@/cotizacion/useCotizacion";
import { ruta } from "@/ruta";
import Aparecer from "@/ui/Aparecer";
import BloqueEmpresa from "./BloqueEmpresa";
import IndicadorPasos from "./IndicadorPasos";
import MensajeError from "./MensajeError";
import PanelCotizacion, { textoCorto } from "./PanelCotizacion";
import Vacio from "./Vacio";
import {
  ayuda,
  botonPrincipal,
  caja,
  cajaCompuesta,
  enlace,
  etiqueta,
  opcional,
} from "./estilos";

const TIEMPO_MINIMO_MS = 3000;

const CONFIANZA = [
  {
    Icono: ShieldCheckIcon,
    titulo: "Cotización sin compromiso",
    texto: "Recibes una propuesta según lo que elegiste.",
  },
  {
    Icono: HeadsetIcon,
    titulo: "Asesoría experta",
    texto: "Un asesor de GUIROSE revisa tu equipo contigo.",
  },
  {
    Icono: TruckIcon,
    titulo: "Envíos a todo el Perú",
    texto: "Llevamos tu motor donde lo necesites.",
  },
];

export default function FormularioDatos() {
  const { seleccion: guardada, listo, vaciar } = useCotizacion ();
  const { equipo, estado } = useEquipoVivo(guardada?.tipo, guardada?.modelo);
  const seleccion = useMemo(
    () =>
      guardada && estado === "vivo"
      ? seleccionVigente(guardada, equipo)
      : guardada,
    [guardada, equipo, estado],
  );
  const resumen = useMemo(
    () => (seleccion ? resolverCotizacion(seleccion, equipo) : null),
    [seleccion, equipo],
  );
  const [datos, setDatos] = useState<DatosCliente>(datosVacios);
  const [sugerenciaCorreo, setSugerenciaCorreo] = useState<string>();
  const [intento, setIntento] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [idCotizacion] = useState(() => crypto.randomUUID());
  const [enviando, setEnviando] = useState(false);
  const [modo, setModo] = useState<Modo>("whatsapp");
  // lista de departamentos, provincias y distritos: se descarga al marcar "empresa"
  const [ubigeo, setUbigeo] = useState<Departamento[] | null>(null);
  const [falloUbigeo, setFalloUbigeo] = useState(false);
  const trampa = useRef<HTMLInputElement>(null);
  const abiertoEn = useRef(0);
  useEffect(() => {
    const alRestaurar = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", alRestaurar);
    return () => window.removeEventListener("pageshow", alRestaurar);
  }, []);
  useEffect(() => {
    let vigente = true;
    leerModo().then((respuesta) => {
      if (vigente) setModo(respuesta);
    });
    return () => {
      vigente = false;
    };
  }, []);
  useEffect(() => {
    if (!datos.comoEmpresa || ubigeo) return;
    let vigente = true;
    cargarUbigeo()
      .then((lista) => {
        if (vigente) setUbigeo(lista);
      })
      .catch(() => {
        if (vigente) setFalloUbigeo(true);
      });
    return () => {
      vigente = false;
    };
  }, [datos.comoEmpresa, ubigeo]);
  const campos = useRef<Partial<Record<Campo, HTMLElement | null>>>({});

  if (!listo) return <div aria-hidden="true" className="min-h-[70vh]" />;
  if (!seleccion || !resumen) return <Vacio />;

  // los errores se muestran recién después del primer intento, y se borran al corregir
  const errores = intento ? validar(datos) : {};
  const documento = DOCUMENTOS[datos.tipoDocumento];

  const cambiar = <K extends Campo>(campo: K, valor: DatosCliente[K]) =>
    setDatos((actual) => ({ ...actual, [campo]: valor }));

  // guarda cada campo para poder enfocar el primero que tenga error
  const registrar = (campo: Campo) => (el: HTMLElement | null) => {
    campos.current[campo] = el;
  };

  const describir = (campo: Campo, conAyuda = false) =>
    [conAyuda ? `ayuda-${campo}` : "", errores[campo] ? `error-${campo}` : ""]
      .filter(Boolean)
      .join(" ") || undefined;

  const enviar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (enviando) return;
    setIntento(true);
    const encontrados = validar(datos);
    const primero = ORDEN.find((campo) => encontrados[campo]);
    if (primero) {
      campos.current[primero]?.focus();
      return;
    }
    if (!WHATSAPP_ASESOR) {
      setAviso(
        "Falta configurar el número de WhatsApp de GUIROSE (src/contenido/contacto.ts).",
      );
      return;
    }
    setEnviando(true);
    const pareceBot =
      Boolean(trampa.current?.value) ||
      Date.now() - abiertoEn.current < TIEMPO_MINIMO_MS;
    if (pareceBot) {
      vaciar();
      window.location.assign(ruta("/cotizacion/gracias"));
      return;
    }
    // código y nombres del distrito elegido para la empresa
    const ubicacion =
      datos.comoEmpresa && ubigeo && datos.distrito
        ? ubicacionDe(ubigeo, datos.distrito)
        : undefined;
    const mensaje = armarMensaje(resumen, datos, ubicacion);
    const enlaceWa = enlaceWhatsApp(WHATSAPP_ASESOR, mensaje);
    const motor = `${resumen.nombreMotor} - ${resumen.variante.codigo}`;
    if (modo === "pdf") {
      // modo PDF: no se abre WhatsApp y la pantalla de gracias pide el PDF con este código
      guardarEnvio({
        enlace: enlaceWa,
        motor,
        abierto: false,
        pdf: {
          id: idCotizacion,
          nombreMotor: resumen.nombreMotor,
          detalle: [
            seleccion.tipo.replace("-", " "),
            ...resumen.caracteristicas,
          ].join(" - "),
        },
      });
    } else {
      const ventana = window.open(enlaceWa, "_blank");
      if (ventana) ventana.opener = null;
      guardarEnvio({ enlace: enlaceWa, motor, abierto: ventana !== null });
    }
    // si Supabase falla, el cliente igual envió por WhatsApp y no se le muestra error
    await guardarCotizacion({
      id: idCotizacion,
      datos,
      seleccion,
      sinEquipamiento: resumen.sinEquipamiento,
      mensaje,
      ubicacion,
    });
    window.location.assign(ruta("/cotizacion/gracias"));
  };

  return (
    <div className="mx-auto max-w-[1440px] px-6 pt-8 pb-12 lg:px-[67px] lg:pb-16">
      {/* título y pasos */}
      <div className="flex flex-col-reverse gap-5 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
        <div>
          <h1 className="text-[32px] leading-tight font-bold tracking-[-0.02em] text-guirose-marino lg:text-[40px]">
            Déjanos tus datos
          </h1>
          <p className="mt-2 text-lg text-guirose-texto">
            Todos los campos son obligatorios, salvo los que dicen «opcional».
          </p>
        </div>
        <div className="lg:mt-1.5">
          <IndicadorPasos actual={2} />
        </div>
      </div>
      <div className="relative mt-4 h-px bg-guirose-espuma-fuerte">
        <span className="absolute top-0 left-0 h-0.5 w-24 -translate-y-px bg-guirose-azul" />
      </div>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-8">
          {/* resumen en celular */}
          <details className="group rounded-2xl border border-guirose-espuma-fuerte bg-guirose-espuma lg:hidden">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 text-base font-semibold text-guirose-marino [&::-webkit-details-marker]:hidden">
              <span>Tu cotización: {textoCorto(resumen)}</span>
              <CaretDownIcon
                aria-hidden="true"
                className="h-5 w-5 shrink-0 transition duration-150 ease-out group-open:rotate-180"
              />
            </summary>
            <PanelCotizacion
              resumen={resumen}
              titulo={false}
              className="border-0 px-4 pt-0 pb-2"
            />
          </details>

          <Aparecer>
            <form
              noValidate
              onSubmit={enviar}
              className="rounded-2xl border-[1.5px] border-guirose-espuma-fuerte bg-white p-5 sm:p-7"
            >
              {/* campo trampa que las personas no ven y si llega lleno lo hizo un programa */}
              <div
                aria-hidden="true"
                className="absolute -left-[9999px] h-px w-px overflow-hidden"
              >
                <label htmlFor="sitio_web">No llenar este campo</label>
                <input
                  ref={trampa}
                  id="sitio_web"
                  name="sitio_web"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>
              <h2 className="text-2xl font-bold text-guirose-marino">
                Tus datos
              </h2>
              <div className="mt-5 grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
                {/* nombres */}
                <div>
                  <label htmlFor="nombres" className={etiqueta}>
                    Nombres
                  </label>
                  <input
                    id="nombres"
                    ref={(el) => {
                      campos.current.nombres = el;
                    }}
                    type="text"
                    autoComplete="given-name"
                    maxLength={100}
                    enterKeyHint="next"
                    value={datos.nombres}
                    onChange={(e) => cambiar("nombres", e.target.value)}
                    aria-invalid={Boolean(errores.nombres)}
                    aria-describedby={describir("nombres")}
                    className={caja(errores.nombres)}
                  />
                  <MensajeError id="error-nombres" texto={errores.nombres} />
                </div>

                {/* apellidos */}
                <div>
                  <label htmlFor="apellidos" className={etiqueta}>
                    Apellidos
                  </label>
                  <input
                    id="apellidos"
                    ref={(el) => {
                      campos.current.apellidos = el;
                    }}
                    type="text"
                    autoComplete="family-name"
                    maxLength={100}
                    enterKeyHint="next"
                    value={datos.apellidos}
                    onChange={(e) => cambiar("apellidos", e.target.value)}
                    aria-invalid={Boolean(errores.apellidos)}
                    aria-describedby={describir("apellidos")}
                    className={caja(errores.apellidos)}
                  />
                  <MensajeError
                    id="error-apellidos"
                    texto={errores.apellidos}
                  />
                </div>

                {/* celular */}
                <div>
                  <label htmlFor="celular" className={etiqueta}>
                    Celular (WhatsApp)
                  </label>
                  <div className={cajaCompuesta(errores.celular)}>
                    <span className="flex items-center border-r-[1.5px] border-[#D9E3EE] px-4 text-[17px] font-semibold text-guirose-marino">
                      +51
                    </span>
                    <input
                      id="celular"
                      ref={(el) => {
                        campos.current.celular = el;
                      }}
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      enterKeyHint="next"
                      placeholder="987 654 321"
                      maxLength={11}
                      value={datos.celular}
                      onChange={(e) =>
                        cambiar("celular", formatearCelular(e.target.value))
                      }
                      aria-invalid={Boolean(errores.celular)}
                      aria-describedby={describir("celular", true)}
                      className="min-w-0 flex-1 bg-transparent px-4 text-[17px] text-guirose-marino outline-none placeholder:text-[#6B8299]"
                    />
                  </div>
                  <p id="ayuda-celular" className={ayuda}>
                    Te escribiremos a este número.
                  </p>
                  <MensajeError id="error-celular" texto={errores.celular} />
                </div>

                {/* documento */}
                <div>
                  <label htmlFor="documento" className={etiqueta}>
                    Documento
                  </label>
                  <div className={cajaCompuesta(errores.documento)}>
                    <div className="relative flex shrink-0 items-center gap-2 border-r-[1.5px] border-[#D9E3EE] bg-[#F5FAFF] pr-3 pl-4">
                      <span
                        aria-hidden="true"
                        className="text-[17px] font-semibold text-guirose-marino"
                      >
                        {documento.corto}
                      </span>
                      <CaretDownIcon
                        aria-hidden="true"
                        weight="bold"
                        className="h-4 w-4 text-guirose-marino"
                      />
                      <select
                        aria-label="Tipo de documento"
                        value={datos.tipoDocumento}
                        onChange={(e) => {
                          cambiar(
                            "tipoDocumento",
                            e.target.value as TipoDocumento,
                          );
                          cambiar("documento", "");
                        }}
                        className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-[17px] opacity-0"
                      >
                        {(Object.keys(DOCUMENTOS) as TipoDocumento[]).map(
                          (tipo) => (
                            <option key={tipo} value={tipo} className="py-3">
                              {DOCUMENTOS[tipo].nombre}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                    <input
                      id="documento"
                      ref={(el) => {
                        campos.current.documento = el;
                      }}
                      type="text"
                      inputMode={documento.soloNumeros ? "numeric" : "text"}
                      autoComplete="off"
                      autoCapitalize="characters"
                      enterKeyHint="next"
                      placeholder={documento.ejemplo}
                      maxLength={documento.largo}
                      value={datos.documento}
                      onChange={(e) =>
                        cambiar(
                          "documento",
                          documento.soloNumeros
                            ? e.target.value.replace(/\D/g, "")
                            : e.target.value
                                .replace(/[^a-z0-9]/gi, "")
                                .toUpperCase(),
                        )
                      }
                      aria-invalid={Boolean(errores.documento)}
                      aria-describedby={describir("documento", true)}
                      className="min-w-0 flex-1 bg-transparent px-4 text-[17px] text-guirose-marino outline-none placeholder:text-[#6B8299]"
                    />
                  </div>
                  <p id="ayuda-documento" className={ayuda}>
                    {documento.ayuda}
                  </p>
                  <MensajeError
                    id="error-documento"
                    texto={errores.documento}
                  />
                </div>

                {/* correo */}
                <div>
                  <label htmlFor="correo" className={etiqueta}>
                    Correo<span className={opcional}>(opcional)</span>
                  </label>
                  <input
                    id="correo"
                    ref={(el) => {
                      campos.current.correo = el;
                    }}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    enterKeyHint="next"
                    placeholder="tucorreo@ejemplo.com"
                    value={datos.correo}
                    onChange={(e) => {
                      cambiar("correo", e.target.value);
                      setSugerenciaCorreo(undefined);
                    }}
                    onBlur={() =>
                      setSugerenciaCorreo(sugerirCorreo(datos.correo))
                    }
                    aria-invalid={Boolean(errores.correo)}
                    aria-describedby={describir("correo", true)}
                    className={caja(errores.correo)}
                  />
                  <p id="ayuda-correo" className={ayuda}>
                    Si prefieres recibir la propuesta también por correo.
                  </p>
                  {sugerenciaCorreo && (
                    <p className={`${ayuda} mt-1.5`} aria-live="polite">
                      ¿Quisiste decir{" "}
                      <button
                        type="button"
                        onClick={() => {
                          cambiar("correo", sugerenciaCorreo);
                          setSugerenciaCorreo(undefined);
                        }}
                        className="min-h-[44px] touch-manipulation font-semibold text-guirose-accion underline underline-offset-4"
                      >
                        {sugerenciaCorreo}
                      </button>
                      ?
                    </p>
                  )}
                  <MensajeError id="error-correo" texto={errores.correo} />
                </div>

                {/* ciudad o puerto */}
                <div>
                  <label htmlFor="ciudad" className={etiqueta}>
                    Ciudad o puerto<span className={opcional}>(opcional)</span>
                  </label>
                  <input
                    id="ciudad"
                    ref={(el) => {
                      campos.current.ciudadPuerto = el;
                    }}
                    type="text"
                    autoComplete="off"
                    maxLength={60}
                    enterKeyHint="next"
                    placeholder="Por ejemplo: Paita, Ilo, Chimbote"
                    value={datos.ciudadPuerto}
                    onChange={(e) => cambiar("ciudadPuerto", e.target.value)}
                    aria-invalid={Boolean(errores.ciudadPuerto)}
                    aria-describedby={describir("ciudadPuerto", true)}
                    className={caja(errores.ciudadPuerto)}
                  />
                  <p id="ayuda-ciudadPuerto" className={ayuda}>
                    ¿Dónde usarás el motor? Así el asesor llega con la
                    información de tu zona.
                  </p>
                  <MensajeError
                    id="error-ciudadPuerto"
                    texto={errores.ciudadPuerto}
                  />
                </div>

                {/* casilla: cotizar a nombre de una empresa */}
                <label
                  className={`flex cursor-pointer items-start gap-3.5 rounded-xl border-2 p-4 text-[17px] leading-snug text-guirose-marino transition-colors duration-150 sm:col-span-2 ${
                    datos.comoEmpresa
                      ? "border-guirose-accion bg-guirose-espuma"
                      : "border-transparent bg-[#F5FAFF]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={datos.comoEmpresa}
                    onChange={(e) => cambiar("comoEmpresa", e.target.checked)}
                    aria-controls="bloque-empresa"
                    className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-guirose-accion"
                  />
                  <span>
                    <span className="block font-semibold">
                      Quiero la cotización a nombre de una empresa
                    </span>
                    <span className="mt-0.5 block text-[15px] text-guirose-texto">
                      Te pediremos el RUC para la factura.
                    </span>
                  </span>
                </label>

                {datos.comoEmpresa && (
                  <BloqueEmpresa
                    datos={datos}
                    errores={errores}
                    cambiar={cambiar}
                    describir={describir}
                    registrar={registrar}
                    ubigeo={ubigeo}
                    falloUbigeo={falloUbigeo}
                  />
                )}

                {/* comentario */}
                <div className="sm:col-span-2">
                  <label htmlFor="comentario" className={etiqueta}>
                    ¿Algo más que debamos saber?
                    <span className={opcional}>(opcional)</span>
                  </label>
                  <textarea
                    id="comentario"
                    rows={3}
                    maxLength={500}
                    placeholder="Por ejemplo: lo uso para pesca en Paita, tengo una embarcación de 8 metros."
                    value={datos.comentario}
                    onChange={(e) => cambiar("comentario", e.target.value)}
                    className={`${caja()} h-auto min-h-24 resize-y py-3 leading-snug`}
                  />
                </div>

                {/* privacidad: antes del botón */}
                <div className="sm:col-span-2">
                  <label
                    className={`flex cursor-pointer items-start gap-3.5 rounded-xl p-4 text-base leading-snug text-guirose-marino ${
                      errores.acepta
                        ? "bg-[#FDECEC] ring-2 ring-[#C62828]"
                        : "bg-[#F5FAFF]"
                    }`}
                  >
                    <input
                      ref={(el) => {
                        campos.current.acepta = el;
                      }}
                      type="checkbox"
                      checked={datos.acepta}
                      onChange={(e) => cambiar("acepta", e.target.checked)}
                      aria-invalid={Boolean(errores.acepta)}
                      aria-describedby={describir("acepta")}
                      className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-guirose-accion"
                    />
                    <span>
                      Acepto la{" "}
                      <a
                        href={ruta("/privacidad")}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-guirose-accion underline underline-offset-2"
                      >
                        Política de privacidad
                        <span className="sr-only">
                          {" "}
                          (se abre en otra pestaña)
                        </span>
                      </a>{" "}
                      de GUIROSE. Usamos tus datos solo para esta cotización
                      {datos.comoEmpresa
                        ? " y para emitir la factura de tu empresa."
                        : "."}
                    </span>
                  </label>
                  <MensajeError id="error-acepta" texto={errores.acepta} />
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={enviando}
                    className={`${botonPrincipal} disabled:cursor-wait disabled:opacity-70`}
                  >
                    {modo === "pdf" ? (
                      <FilePdfIcon aria-hidden="true" className="h-6 w-6" />
                    ) : (
                      <WhatsappLogoIcon
                        aria-hidden="true"
                        className="h-6 w-6"
                      />
                    )}
                    {enviando ? (
                      <span>
                        {modo === "pdf"
                          ? "Preparando tu cotización..."
                          : "Enviando..."}
                      </span>
                    ) : modo === "pdf" ? (
                      <>
                        <span className="hidden sm:inline">
                          Ver mi cotización con precios
                        </span>
                        <span className="sm:hidden">Ver mi cotización</span>
                      </>
                    ) : (
                      <>
                        <span className="hidden sm:inline">
                          Enviar cotización por WhatsApp
                        </span>
                        <span className="sm:hidden">Enviar por WhatsApp</span>
                      </>
                    )}
                  </button>
                  {aviso && (
                    <p
                      role="alert"
                      className="mt-3 rounded-lg bg-[#FDECEC] px-4 py-3 text-[15px] font-semibold text-[#8A1C1C]"
                    >
                      {aviso}
                    </p>
                  )}
                  <p className="mt-3 text-center text-[15px] text-guirose-texto">
                    {modo === "pdf"
                      ? "Guardamos tu cotización y te mostramos tu PDF con los precios."
                      : "Se abrirá WhatsApp con tu cotización lista para enviar."}
                  </p>
                </div>
              </div>
            </form>
          </Aparecer>

          {/* franja de confianza */}
          <ul className="grid gap-3 sm:grid-cols-3">
            {CONFIANZA.map(({ Icono, titulo, texto }) => (
              <li
                key={titulo}
                className="flex items-start gap-3.5 rounded-2xl bg-guirose-espuma p-4"
              >
                <Icono
                  aria-hidden="true"
                  className="h-8 w-8 shrink-0 text-guirose-accion"
                />
                <p>
                  <span className="block text-[17px] leading-snug font-bold text-guirose-marino">
                    {titulo}
                  </span>
                  <span className="mt-1 block text-[15px] leading-snug text-guirose-texto">
                    {texto}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </div>

        {/* resumen en escritorio */}
        <PanelCotizacion
          resumen={resumen}
          className="hidden lg:sticky lg:top-[140px] lg:block"
        >
          {!resumen.sinEquipamiento && (
            <a
              href={ruta(`/equipamiento/${seleccion.tipo}/${seleccion.modelo}`)}
              className={`${enlace} mt-2 w-full justify-center`}
            >
              <ArrowLeftIcon aria-hidden="true" className="h-[18px] w-[18px]" />
              Volver al equipamiento
            </a>
          )}
        </PanelCotizacion>
      </div>
    </div>
  );
}
