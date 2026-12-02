import emailSpellChecker from "@zootools/email-spell-checker";

// Datos que deja el cliente y reglas de validacion
export type TipoDocumento = "dni" | "ce";

export type DatosCliente = {
  nombres: string;
  apellidos: string;
  celular: string;
  tipoDocumento: TipoDocumento;
  documento: string;
  correo: string;
  ciudadPuerto: string;
  // datos de la empresa
  comoEmpresa: boolean;
  empresaRuc: string;
  empresaRazonSocial: string;
  empresaTelefono: string;
  empresaDireccion: string;
  // codigos de ubigeo elegidos
  departamento: string;
  provincia: string;
  distrito: string;
  comentario: string;
  acepta: boolean;
};

export type Campo = keyof DatosCliente;
export type Errores = Partial<Record<Campo, string>>;

export const DOCUMENTOS: Record<
  TipoDocumento,
  {
    nombre: string;
    corto: string;
    largo: number;
    ejemplo: string;
    soloNumeros: boolean;
    ayuda: string;
  }
> = {
  dni: {
    nombre: "DNI",
    corto: "DNI",
    largo: 8,
    ejemplo: "8 dígitos",
    soloNumeros: true,
    ayuda: "Lo usamos solo para preparar tu cotización.",
  },
  ce: {
    nombre: "Carné ext.",
    corto: "CE",
    largo: 12,
    ejemplo: "Hasta 12 caracteres",
    soloNumeros: false,
    ayuda: "Para clientes extranjeros con carné de extranjería.",
  },
};

export const datosVacios: DatosCliente = {
  nombres: "",
  apellidos: "",
  celular: "",
  tipoDocumento: "dni",
  documento: "",
  correo: "",
  ciudadPuerto: "",
  comoEmpresa: false,
  empresaRuc: "",
  empresaRazonSocial: "",
  empresaTelefono: "",
  empresaDireccion: "",
  departamento: "",
  provincia: "",
  distrito: "",
  comentario: "",
  acepta: false,
};

export const soloDigitos = (texto: string) => texto.replace(/\D/g, "");

export const formatearCelular = (texto: string) =>
  soloDigitos(texto)
    .slice(0, 9)
    .replace(/(\d{3})(?=\d)/g, "$1 ");

export function rucValido(ruc: string): boolean {
  if (!/^(10|15|16|17|20)\d{9}$/.test(ruc)) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce(
    (total, peso, i) => total + peso * Number(ruc[i]),
    0,
  );
  const resultado = 11 - (suma % 11);
  const digito = resultado === 10 ? 0 : resultado === 11 ? 1 : resultado;
  return digito === Number(ruc[10]);
}

// dominios de Perú
const DOMINIOS_PERU = [
  "pe",
  "com.pe",
  "edu.pe",
  "gob.pe",
  "org.pe",
  "net.pe",
  "nom.pe",
];

// Devuelve el correo corregido si el dominio parece un error de tipeo
export function sugerirCorreo(correo: string): string | undefined {
  const texto = correo.trim();
  if (!texto.includes("@")) return undefined;
  const sugerencia = emailSpellChecker.run({
    email: texto,
    topLevelDomains: [...emailSpellChecker.POPULAR_TLDS, ...DOMINIOS_PERU],
  });
  return sugerencia?.full;
}

// orden en pantalla
export const ORDEN: Campo[] = [
  "nombres",
  "apellidos",
  "celular",
  "documento",
  "correo",
  "ciudadPuerto",
  "empresaRuc",
  "empresaRazonSocial",
  "empresaTelefono",
  "empresaDireccion",
  "departamento",
  "acepta",
];

export function validar(d: DatosCliente): Errores {
  const e: Errores = {};
  const documento = d.documento.trim();
  const correo = d.correo.trim();

  if (d.nombres.trim().length < 3) e.nombres = "Escribe tus nombres.";
  if (d.apellidos.trim().length < 3) e.apellidos = "Escribe tus apellidos.";

  if (!/^9\d{8}$/.test(soloDigitos(d.celular)))
    e.celular = "Escribe un celular de 9 dígitos que empiece con 9.";

  if (d.tipoDocumento === "dni") {
    if (!/^\d{8}$/.test(documento)) e.documento = "El DNI tiene 8 dígitos.";
    else if (/^(\d)\1{7}$/.test(documento))
      e.documento = "Revisa tu DNI: no puede tener todos los dígitos iguales.";
  }
  if (d.tipoDocumento === "ce" && !/^[A-Z0-9]{8,12}$/i.test(documento))
    e.documento = "El carné tiene entre 8 y 12 letras o números.";

  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo))
    e.correo = "Revisa el correo, por ejemplo: nombre@gmail.com.";

  if (d.ciudadPuerto.trim().length > 60)
    e.ciudadPuerto = "Escribe un máximo de 60 letras.";

  if (d.comoEmpresa) {
    const ruc = d.empresaRuc.trim();
    if (!/^(10|15|16|17|20)\d{9}$/.test(ruc))
      e.empresaRuc = "El RUC tiene 11 dígitos y empieza con 10 o 20.";
    else if (!rucValido(ruc))
      e.empresaRuc = "Revisa el RUC: tiene 11 dígitos y alguno no coincide.";

    if (d.empresaRazonSocial.trim().length < 3)
      e.empresaRazonSocial = "Escribe la razón social.";

    const telefono = soloDigitos(d.empresaTelefono);
    if (telefono && !/^\d{6,9}$/.test(telefono))
      e.empresaTelefono = "Escribe un teléfono de 6 a 9 números. Si es fijo, incluye el código de tu ciudad.";

    // la ubicación es opcional
    if ((d.departamento || d.provincia || d.distrito) && !d.distrito)
      e.departamento = "Elige departamento, provincia y distrito, o deja los tres vacíos.";
  }

  if (!d.acepta) e.acepta = "Marca la casilla para continuar.";

  return e;
}