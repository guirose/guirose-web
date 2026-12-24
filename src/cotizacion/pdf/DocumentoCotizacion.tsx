import {
  Circle,
  Document,
  Image,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import { EMPRESA } from "@/contenido/legal";
import {
  DATOS_EMPRESA,
  PUNTO_CON_TABLA,
  TABLA_GARANTIA,
  puntosTerminos,
} from "@/contenido/terminosPdf";
import {
  enLista,
  fechaCorta,
  fechaHora,
  nombreConLargo,
  nombreSinAviso,
  numeroPdf,
  organizarLineas,
  quitarAviso,
  soles,
  textoMotor,
  type DatosPdf,
  type GrupoSistema,
  type LineaNumerada,
} from "../cotizacionPdf";
import { fichaDelModelo, type FichaPdf, type FilaFichaPdf } from "./fichaPdf";

// colores de la web
const MARINO = "#082B4C";
const TEXTO = "#3D4F63";
const BORDE = "#DCEBFA";
const FONDO = "#F5FAFF";
const AMBAR = "#7A4F00";
const AZUL_CLARO = "#2E7DC4"

// nombre del documento del cliente, como en el formulario
const NOMBRE_DOCUMENTO: Record<string, string> = {
  dni: "DNI",
  ce: "Carné ext.",
  ruc: "RUC",
};

export const limpiar = (t: string) => t.replace(/″/g, '"').replace(/′/g, "'");

const e = StyleSheet.create({
  pagina: {
    paddingTop: 26,
    paddingHorizontal: 36,
    paddingBottom: 84,
    fontFamily: "Poppins",
    fontSize: 8.5,
    color: MARINO,
  },
  // el interlineado va aquí y no en la página: en la página borra el número de página
  contenido: { fontSize: 8.5, lineHeight: 1.35 },
  cabecera: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingBottom: 10,
    borderBottomWidth: 2.25,
    borderBottomColor: MARINO,
  },
  logo: { width: 76, height: 33 },
  titulo: { marginTop: 8, fontSize: 16, fontWeight: 800, lineHeight: 1.2 },
  prueba: {
    marginTop: 5,
    alignSelf: "flex-start",
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: "#FDECE7",
    color: "#7E2A0C",
    fontSize: 8,
    fontWeight: 700,
  },
  meta: { flexDirection: "row", gap: 10 },
  metaColumna: { gap: 1.5, alignItems: "flex-end" },
  metaEtiqueta: { color: TEXTO },
  negrita: { fontWeight: 700 },
  cliente: {
    marginTop: 8,
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: FONDO,
    borderWidth: 0.75,
    borderColor: BORDE,
  },
  clienteFila: { flexDirection: "row", gap: 8 },
  dato: { flex: 1 },
  datoEtiqueta: { fontSize: 8, color: TEXTO },
  motor: {
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1.1,
    borderColor: MARINO,
  },
  motorNombre: { fontSize: 11, fontWeight: 700, lineHeight: 1.3 },
  motorDetalle: { color: TEXTO },
  motorPrecio: { fontSize: 12, fontWeight: 800, lineHeight: 1.3 },
  sistema: { marginTop: 6 },
  sistemaTitulo: {
    fontSize: 9.5,
    fontWeight: 700,
    marginBottom: 2,
    lineHeight: 1.3,
  },
  fila: {
    flexDirection: "row",
    paddingVertical: 1.8,
    paddingHorizontal: 6,
    borderBottomWidth: 0.75,
    borderBottomColor: "#E4ECF4",
  },
  filaCabecera: { borderBottomColor: "#B9CBDD" },
  cabeceraTexto: { fontSize: 8, fontWeight: 600, color: TEXTO },
  colN: { width: "6%", color: TEXTO },
  colDescripcion: { width: "50%", paddingRight: 6 },
  colCantidad: { width: "10%", textAlign: "right" },
  colPrecio: { width: "17%", textAlign: "right" },
  colImporte: { width: "17%", textAlign: "right" },
  aConfirmar: { color: AMBAR, fontWeight: 600 },
  etiqueta: { color: AMBAR, fontSize: 7.5, fontWeight: 700 },
  filaSubtotal: { flexDirection: "row", paddingTop: 4, paddingHorizontal: 6 },
  incluido: {
    marginTop: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: FONDO,
    borderWidth: 0.75,
    borderColor: BORDE,
  },
  cierre: {
    marginTop: 10,
    flexDirection: "row",
    gap: 14,
    alignItems: "flex-start",
  },
  confirmar: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 6,
    backgroundColor: "#FFF4DB",
    borderWidth: 0.75,
    borderColor: "#F2D49A",
    color: "#5C3B00",
  },
  totales: { marginLeft: "auto", width: 230, gap: 3 },
  total: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  totalFinal: {
    marginTop: 3,
    paddingTop: 6,
    borderTopWidth: 1.5,
    borderTopColor: MARINO,
    fontSize: 11,
    fontWeight: 800,
    lineHeight: 1.3,
  },
  pie: {
    position: "absolute",
    left: 36,
    right: 36,
    bottom: 20,
    height: 60,
    paddingTop: 6,
    borderTopWidth: 0.75,
    borderTopColor: BORDE,
    fontSize: 7.5,
    lineHeight: 1.45,
    color: TEXTO,
  },
  pieEmpresa: { marginTop: 2 },
  // hoja de la ficha técnica
  fichaArriba: { marginTop: 12, flexDirection: "row", gap: 14 },
  fichaTitulos: { flex: 1, justifyContent: "center", gap: 4 },
  fichaModelo: { fontSize: 20, fontWeight: 800, lineHeight: 1.15 },
  fichaSubtitulo: { color: TEXTO, fontSize: 9 },
  fichaEtiquetas: {
    marginTop: 3,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  fichaEtiqueta: {
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 8,
    backgroundColor: FONDO,
    borderWidth: 0.75,
    borderColor: BORDE,
    fontSize: 7.5,
    fontWeight: 600,
  },
  fichaFoto: {
    width: 232,
    height: 187,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: FONDO,
    borderWidth: 0.75,
    borderColor: BORDE,
  },
  fichaImagen: { width: 218, height: 172, objectFit: "contain" },
  fichaGrupos: { marginTop: 12, flexDirection: "row", gap: 10 },
  fichaGrupo: { flex: 1, gap: 5 },
  fichaTabla: { borderWidth: 0.75, borderColor: BORDE, borderRadius: 4 },
  fichaFila: {
    flexDirection: "row",
    borderBottomWidth: 0.75,
    borderBottomColor: BORDE,
  },
  fichaFilaUltima: { borderBottomWidth: 0 },
  fichaEtiquetaFila: {
    width: "46%",
    paddingVertical: 4,
    paddingHorizontal: 7,
    backgroundColor: FONDO,
    color: TEXTO,
    fontWeight: 600,
  },
  fichaValor: {
    flex: 1,
    paddingVertical: 4,
    paddingHorizontal: 7,
    fontWeight: 700,
  },
  fichaServicios: { marginTop: 12, flexDirection: "row", gap: 10 },
  fichaCuadro: {
    flex: 1,
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 0.75,
    borderColor: BORDE,
  },
  fichaCuadroExtra: { borderStyle: "dashed", borderColor: "#B9CBDD" },
  fichaCuadroTitulo: { fontSize: 9.5, fontWeight: 700, lineHeight: 1.3 },
  fichaCuadroNota: { marginTop: -3, fontSize: 7.5, color: TEXTO },
  fichaItem: { flexDirection: "row", gap: 6, alignItems: "flex-start" },
  fichaItemTexto: { flex: 1, color: "#2B3F55" },
  // hojas de fotos y términos
  cabeceraHoja: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingBottom: 9,
    borderBottomWidth: 2.25,
    borderBottomColor: MARINO,
  },
  tituloHoja: { marginTop: 7, fontSize: 15, fontWeight: 800, lineHeight: 1.2 },
  codigoHoja: { color: TEXTO, textAlign: "right" },
  motorFoto: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: FONDO,
    borderWidth: 0.75,
    borderColor: BORDE,
  },
  motorImagen: { width: 62, height: 62, objectFit: "contain" },
  motorTitulo: { fontSize: 10.5, fontWeight: 700, lineHeight: 1.3 },
  filaSistemas: { marginTop: 10, flexDirection: "row", gap: 12 },
  seccionFotos: { flex: 1 },
  encabezadoSistema: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 5,
  },
  romano: {
    minWidth: 22,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 4,
    backgroundColor: MARINO,
  },
  romanoMas: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: MARINO,
  },
  insignia: { alignItems: "center", justifyContent: "center" },
  insigniaTexto: {
    color: "#FFFFFF",
    fontWeight: 800,
    lineHeight: 1,
    textAlign: "center",
    position: "relative",
    top: -0.8,
  },
  tituloSistemaFotos: { fontSize: 9.5, fontWeight: 700, lineHeight: 1.3 },
  tarjetas: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  tarjeta: {
    width: 69,
    minHeight: 88,
    alignItems: "center",
    gap: 3,
    paddingTop: 7,
    paddingBottom: 6,
    paddingHorizontal: 4,
    borderRadius: 6,
    borderWidth: 0.75,
    borderColor: BORDE,
    backgroundColor: FONDO,
  },
  tarjetaFoto: { width: 46, height: 46, objectFit: "contain" },
  tarjetaSinFoto: { width: 46, height: 46 },
  tarjetaNumero: {
    position: "absolute",
    top: 4,
    left: 4,
    minWidth: 15,
    height: 15,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: MARINO,
  },
  tarjetaNombre: {
    fontSize: 7.3,
    fontWeight: 600,
    lineHeight: 1.25,
    textAlign: "center",
  },
  punto: { marginTop: 9, flexDirection: "row", gap: 8 },
  puntoNumero: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: MARINO,
  },
  puntoCuerpo: { flex: 1 },
  puntoTitulo: { fontSize: 9.5, fontWeight: 700, lineHeight: 1.3 },
  puntoTexto: { marginTop: 2, color: "#2B3F55" },
  tabla: { marginTop: 5, borderWidth: 0.75, borderColor: BORDE },
  tablaFila: {
    flexDirection: "row",
    borderBottomWidth: 0.75,
    borderBottomColor: BORDE,
  },
  tablaCelda: { flex: 1, paddingVertical: 2.5, paddingHorizontal: 6 },
  tablaCabecera: { backgroundColor: FONDO, fontWeight: 600, color: TEXTO },
  numeroPagina: {
    position: "absolute",
    left: 36,
    right: 36,
    bottom: 20,
    textAlign: "right",
    fontSize: 7.5,
    color: TEXTO,
  },
});

type Props = {
  datos: DatosPdf;
  nombreMotor: string;
  detalle: string;
  logo: string;
  fotoLinea: (nombre: string) => string | undefined;
  fotoMotor?: string;
};

const suma = (lineas: LineaNumerada[]) =>
  lineas.reduce(
    (t, l) =>
      l.estado === "ok" || l.estado === "medida_por_confirmar"
        ? t + (l.importe ?? 0)
        : t,
    0,
  );

function Fila({ linea }: { linea: LineaNumerada }) {
  const pendiente =
    linea.estado === "a_confirmar" || linea.estado === "sin_precio";
  const textoPendiente =
    linea.estado === "a_confirmar" ? "A confirmar" : "Por cotizar";
  const medida = linea.estado === "medida_por_confirmar";
  return (
    <View style={e.fila} wrap={false}>
      <Text style={e.colN}>{linea.n}</Text>
      <Text style={e.colDescripcion}>
        {limpiar(medida ? quitarAviso(linea.nombre) : linea.nombre)}
        {medida && <Text style={e.etiqueta}>{"  MEDIDA POR CONFIRMAR"}</Text>}
      </Text>
      <Text style={e.colCantidad}>{linea.cantidad ?? "-"}</Text>
      {pendiente ? (
        <>
          <Text style={[e.colPrecio, e.aConfirmar]}>{textoPendiente}</Text>
          <Text style={[e.colImporte, e.aConfirmar]}>{textoPendiente}</Text>
        </>
      ) : (
        <>
          <Text style={e.colPrecio}>
            {linea.precio === null ? "-" : numeroPdf(linea.precio)}
          </Text>
          <Text style={e.colImporte}>
            {linea.importe === null ? "-" : numeroPdf(linea.importe)}
          </Text>
        </>
      )}
    </View>
  );
}

function Sistema({
  grupo,
  conColumnas,
}: {
  grupo: GrupoSistema;
  conColumnas: boolean;
}) {
  const { lineas } = grupo;
  const titulo = `${grupo.romano}. ${grupo.titulo}`;
  const faltan = lineas.some(
    (l) => l.estado === "a_confirmar" || l.estado === "sin_precio",
  );
  return (
    <View style={e.sistema}>
      {/* el título va pegado a la primera fila: no queda solo al final de una hoja */}
      <View wrap={false}>
        {/* los nombres de las columnas van una sola vez, sobre el primer sistema */}
        {conColumnas && (
          <View style={[e.fila, e.filaCabecera]}>
            <Text style={[e.colN, e.cabeceraTexto]}>N°</Text>
            <Text style={[e.colDescripcion, e.cabeceraTexto]}>Descripción</Text>
            <Text style={[e.colCantidad, e.cabeceraTexto]}>Cant.</Text>
            <Text style={[e.colPrecio, e.cabeceraTexto]}>P. unit. (S/)</Text>
            <Text style={[e.colImporte, e.cabeceraTexto]}>Importe (S/)</Text>
          </View>
        )}
        <Text style={[e.sistemaTitulo, conColumnas ? { marginTop: 5 } : {}]}>
          {titulo}
        </Text>
        <Fila linea={lineas[0]} />
      </View>
      {lineas.slice(1).map((l, i) => (
        <Fila key={`${l.n}-${i}`} linea={l} />
      ))}
      <View style={e.filaSubtotal} wrap={false}>
        <Text style={e.colN} />
        <Text style={[e.colDescripcion, e.negrita]}>
          {faltan ? "Subtotal (sin lo que falta confirmar)" : "Subtotal"}
        </Text>
        <Text style={e.colCantidad} />
        <Text style={e.colPrecio} />
        <Text style={[e.colImporte, e.negrita]}>{numeroPdf(suma(lineas))}</Text>
      </View>
    </View>
  );
}

function Cabecera({
  logo,
  titulo,
  codigo,
}: {
  logo: string;
  titulo: string;
  codigo: string;
}) {
  return (
    <View style={e.cabeceraHoja}>
      <View>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf no usa alt */}
        <Image src={logo} style={e.logo} />
        <Text style={e.tituloHoja}>{titulo}</Text>
      </View>
      <View style={e.codigoHoja}>
        <Text>Código</Text>
        <Text style={e.negrita}>{codigo}</Text>
      </View>
    </View>
  );
}

function PieCorto({ titulo }: { titulo: string }) {
  return (
    <View style={e.pie} fixed>
      <Text>
        {titulo} - {DATOS_EMPRESA}
      </Text>
    </View>
  );
}

function Tarjeta({
  linea,
  fotoLinea,
}: {
  linea: LineaNumerada;
  fotoLinea: Props["fotoLinea"];
}) {
  const nombre = limpiar(quitarAviso(nombreConLargo(linea)));
  const src = fotoLinea(linea.nombre);
  return (
    <View style={e.tarjeta} wrap={false}>
      {src ? (
        // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf no usa alt
        <Image src={src} style={e.tarjetaFoto} />
      ) : (
        <View style={e.tarjetaSinFoto} />
      )}
      <View style={[e.tarjetaNumero, e.insignia]}>
        <Text style={[e.insigniaTexto, { fontSize: 7.5 }]}>{linea.n}</Text>
      </View>
      <Text style={e.tarjetaNombre}>{nombre}</Text>
    </View>
  );
}

function SeccionFotos({
  romano,
  titulo,
  lineas,
  fotoLinea,
}: {
  romano: string;
  titulo: string;
  lineas: LineaNumerada[];
  fotoLinea: Props["fotoLinea"];
}) {
  return (
    <View style={e.seccionFotos} wrap={false}>
      <View style={e.encabezadoSistema}>
        <View style={[e.romano, e.insignia, romano === "+" ? e.romanoMas : {}]}>
          <Text
            style={[
              e.insigniaTexto,
              { fontSize: 8.5 },
              romano === "+" ? { color: MARINO } : {},
            ]}
          >
            {romano}
          </Text>
        </View>
        <Text style={e.tituloSistemaFotos}>{titulo}</Text>
      </View>
      <View style={e.tarjetas}>
        {lineas.map((l) => (
          <Tarjeta key={l.n} linea={l} fotoLinea={fotoLinea} />
        ))}
      </View>
    </View>
  );
}

function Visto() {
  return (
    <Svg width={10} height={10} viewBox="0 0 14 14">
      <Circle cx={7} cy={7} r={7} fill={MARINO} />
      <Path
        d="M4 7.2 L6 9.2 L10 4.8"
        stroke="#FFFFFF"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

function Mas() {
  return (
    <Svg width={10} height={10} viewBox="0 0 14 14">
      <Circle
        cx={7}
        cy={7}
        r={6.2}
        stroke={MARINO}
        strokeWidth={1.4}
        fill="none"
      />
      <Path
        d="M7 4 L7 10 M4 7 L10 7"
        stroke={MARINO}
        strokeWidth={1.4}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

function TablaFicha({ filas }: { filas: FilaFichaPdf[] }) {
  return (
    <View style={e.fichaTabla}>
      {filas.map((f, i) => (
        <View
          key={f.etiqueta}
          style={[e.fichaFila, i === filas.length - 1 ? e.fichaFilaUltima : {}]}
          wrap={false}
        >
          <Text style={e.fichaEtiquetaFila}>{f.etiqueta}</Text>
          <Text
            style={[
              e.fichaValor,
              /por confirmar/i.test(f.valor) ? { color: AMBAR } : {},
            ]}
          >
            {limpiar(f.valor)}
          </Text>
        </View>
      ))}
    </View>
  );
}

function ServicioFicha({ texto, extra }: { texto: string; extra?: boolean }) {
  return (
    <View style={e.fichaItem}>
      {extra ? <Mas /> : <Visto />}
      <Text style={e.fichaItemTexto}>{texto}</Text>
    </View>
  );
}

function HojaFicha({
  ficha,
  antesDelModelo,
  modelo,
  codigo,
  logo,
  fotoMotor,
  tituloPie,
}: {
  ficha: FichaPdf;
  antesDelModelo: string;
  modelo: string;
  codigo: string;
  logo: string;
  fotoMotor?: string;
  tituloPie: string;
}) {
  return (
    <Page size="A4" style={e.pagina}>
      <View style={e.contenido}>
        <Cabecera
          logo={logo}
          titulo="Ficha técnica de tu motor"
          codigo={codigo}
        />
        <View style={e.fichaArriba} wrap={false}>
          <View style={e.fichaTitulos}>
            <Text style={e.fichaModelo}>
              {limpiar(antesDelModelo)}
              <Text style={{ color: AZUL_CLARO }}>{modelo}</Text>
            </Text>
            <Text style={e.fichaSubtitulo}>{ficha.subtitulo}</Text>
            <View style={e.fichaEtiquetas}>
              {ficha.etiquetas.map((t) => (
                <Text key={t} style={e.fichaEtiqueta}>
                  {limpiar(t)}
                </Text>
              ))}
            </View>
          </View>
          <View style={e.fichaFoto}>
            {fotoMotor && (
              // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf no usa alt
              <Image src={fotoMotor} style={e.fichaImagen} />
            )}
          </View>
        </View>

        <View style={e.fichaGrupos} wrap={false}>
          <View style={e.fichaGrupo}>
            <Text style={e.sistemaTitulo}>Motor</Text>
            <TablaFicha filas={ficha.motor} />
          </View>
          <View style={e.fichaGrupo}>
            <Text style={e.sistemaTitulo}>Instalación y manejo</Text>
            <TablaFicha filas={ficha.instalacion} />
          </View>
        </View>

        <View style={e.fichaServicios} wrap={false}>
          <View style={e.fichaCuadro}>
            <Text style={e.fichaCuadroTitulo}>Con GUIROSE tienes</Text>
            <ServicioFicha texto="Envíos a nivel nacional" />
            <ServicioFicha texto="Asesoramiento técnico" />
            <ServicioFicha
              texto={`${ficha.garantia}, según los términos de Mercury (hoja 4)`}
            />
            <ServicioFicha texto="Asesoría sobre financiamiento" />
          </View>
          <View style={[e.fichaCuadro, e.fichaCuadroExtra]}>
            <Text style={e.fichaCuadroTitulo}>También te ofrecemos</Text>
            <Text style={e.fichaCuadroNota}>No van incluidos en el precio</Text>
            <ServicioFicha
              texto="Aceite, repuestos y accesorios originales"
              extra
            />
            <ServicioFicha texto="Servicio de instalación" extra />
            <ServicioFicha texto="Mantenimiento preventivo" extra />
          </View>
        </View>
      </View>
      <PieCorto titulo={tituloPie} />
      <Text
        style={e.numeroPagina}
        fixed
        render={({ pageNumber, totalPages }) =>
          `Página ${pageNumber} de ${totalPages}`
        }
      />
    </Page>
  );
}

// los sistemas de 3 fotos o menos van de a dos por fila para ahorrar espacio
function agruparFilas(sistemas: GrupoSistema[]): GrupoSistema[][] {
  const filas: GrupoSistema[][] = [];
  for (let i = 0; i < sistemas.length; i++) {
    const actual = sistemas[i];
    const siguiente = sistemas[i + 1];
    if (
      actual.lineas.length <= 3 &&
      siguiente &&
      siguiente.lineas.length <= 3
    ) {
      filas.push([actual, siguiente]);
      i++;
    } else {
      filas.push([actual]);
    }
  }
  return filas;
}

export default function DocumentoCotizacion({
  datos,
  nombreMotor,
  detalle,
  logo,
  fotoLinea,
  fotoMotor,
}: Props) {
  const titulo = datos.parcial
    ? "Cotización preliminar"
    : "Cotización referencial";
  const { sistemas, incluidos } = organizarLineas(datos);
  const faltan = sistemas
    .flatMap((s) => s.lineas)
    .filter((l) => l.estado === "a_confirmar" || l.estado === "sin_precio");
  const motor = textoMotor(nombreMotor, datos.modelo, detalle);
  const ficha = fichaDelModelo(datos.tipoMotor, datos.modelo);
  const hojaFotos = ficha ? 3 : 2;
  const hojaTerminos = ficha ? 4 : 3;
  const diasValidez = Math.max(
    1,
    Math.round(
      (new Date(datos.validaHasta).getTime() -
        new Date(datos.creadaEn).getTime()) /
        86_400_000,
    ),
  );
  const motorSinPrecio = datos.motor === null;
  // lo que no está sumado: el motor sin precio y las líneas por confirmar
  const pendientes = [
    ...(motorSinPrecio ? ["el motor"] : []),
    ...faltan.map((l) => limpiar(nombreSinAviso(l.nombre))),
  ];
  const nombreDocumento =
    NOMBRE_DOCUMENTO[datos.tipoDocumento ?? ""] ?? "Documento";
  const preciosAl = datos.preciosAl
    ? fechaHora(datos.preciosAl)
    : fechaCorta(datos.creadaEn);

  // primero la cantidad que se entrega y al final el número de su foto en la hoja de fotos
  const textoIncluidos = enLista(
    incluidos.map(
      (l) =>
        `${l.cantidad ?? 1} x ${limpiar(nombreSinAviso(l.nombre))} (foto N° ${l.n})`,
    ),
  );

  return (
    <Document
      title={`${titulo} ${datos.codigo}`}
      author="Representaciones GUIROSE EIRL"
      language="es"
    >
      <Page size="A4" style={e.pagina}>
        <View style={e.contenido}>
          <View style={e.cabecera}>
            <View>
              {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf no usa alt */}
              <Image src={logo} style={e.logo} />
              <Text style={e.titulo}>{titulo}</Text>
              {datos.prueba && (
                <Text style={e.prueba}>
                  ETAPA DE PRUEBA - precios de ejemplo, no válidos para comprar
                </Text>
              )}
            </View>
            <View style={e.meta}>
              <View style={e.metaColumna}>
                <Text style={e.metaEtiqueta}>Código</Text>
                <Text style={e.metaEtiqueta}>Fecha</Text>
                <Text style={e.metaEtiqueta}>Precios al</Text>
                <Text style={e.metaEtiqueta}>Válida hasta</Text>
              </View>
              <View style={e.metaColumna}>
                <Text style={e.negrita}>{datos.codigo}</Text>
                <Text style={e.negrita}>{fechaCorta(datos.creadaEn)}</Text>
                <Text style={e.negrita}>{preciosAl}</Text>
                <Text style={e.negrita}>{fechaCorta(datos.validaHasta)}</Text>
              </View>
            </View>
          </View>

          <View style={e.cliente}>
            <View style={e.clienteFila}>
              <View style={[e.dato, { flex: 1.6 }]}>
                <Text style={e.datoEtiqueta}>Cliente</Text>
                <Text style={e.negrita}>{datos.cliente || "-"}</Text>
              </View>
              <View style={e.dato}>
                <Text style={e.datoEtiqueta}>{nombreDocumento}</Text>
                <Text style={e.negrita}>{datos.documento || "-"}</Text>
              </View>
              <View style={e.dato}>
                <Text style={e.datoEtiqueta}>Celular</Text>
                <Text style={e.negrita}>{datos.celular || "-"}</Text>
              </View>
              <View style={e.dato}>
                <Text style={e.datoEtiqueta}>Ciudad o puerto</Text>
                <Text style={e.negrita}>{datos.ciudad || "-"}</Text>
              </View>
            </View>
            {/* a nombre de una empresa: razón social y RUC en una segunda fila */}
            {datos.empresa && (
              <View style={e.clienteFila}>
                <View style={[e.dato, { flex: 1.6 }]}>
                  <Text style={e.datoEtiqueta}>Empresa</Text>
                  <Text style={e.negrita}>{datos.empresa}</Text>
                </View>
                <View style={e.dato}>
                  <Text style={e.datoEtiqueta}>RUC</Text>
                  <Text style={e.negrita}>{datos.ruc || "-"}</Text>
                </View>
                {/* dos espacios vacíos para que el RUC quede bajo el DNI */}
                <View style={e.dato} />
                <View style={e.dato} />
              </View>
            )}
          </View>

          <View style={e.motor} wrap={false}>
            <View style={{ flex: 1 }}>
              <Text style={e.motorNombre}>{limpiar(motor.titulo)}</Text>
              <Text style={e.motorDetalle}>{limpiar(motor.detalle)}</Text>
            </View>
            <Text style={[e.motorPrecio, motorSinPrecio ? e.aConfirmar : {}]}>
              {motorSinPrecio ? "Por cotizar" : soles(datos.motor ?? 0)}
            </Text>
          </View>

          {sistemas.map((grupo, i) => (
            <Sistema key={grupo.sistema} grupo={grupo} conColumnas={i === 0} />
          ))}

          {incluidos.length > 0 && (
            <View style={e.incluido} wrap={false}>
              <Text>
                <Text style={e.negrita}>
                  Incluido con el motor, sin costo:{" "}
                </Text>
                {textoIncluidos}. Sus fotos están en la hoja {hojaFotos}.
              </Text>
            </View>
          )}

          <View style={e.cierre} wrap={false}>
            {pendientes.length > 0 ? (
              <View style={e.confirmar}>
                <Text>
                  <Text style={e.negrita}>
                    {pendientes.length === 1
                      ? "1 ítem por confirmar: "
                      : `${pendientes.length} ítems por confirmar: `}
                  </Text>
                  {`${enLista(pendientes)}. `}
                  {pendientes.length > 1
                    ? "Tu asesor te dirá su precio cuando los confirmen; no están sumados en el total."
                    : "Tu asesor te dirá su precio cuando lo confirmen; no está sumado en el total."}
                </Text>
              </View>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            <View style={e.totales}>
              <View style={e.total}>
                <Text>Motor</Text>
                <Text>
                  {motorSinPrecio ? "Por cotizar" : soles(datos.motor ?? 0)}
                </Text>
              </View>
              <View style={e.total}>
                <Text>Equipamiento</Text>
                <Text>{soles(datos.equipamiento)}</Text>
              </View>
              <View style={[e.total, e.totalFinal]}>
                <Text>{datos.parcial ? "Total parcial" : "Total"}</Text>
                <Text>{soles(datos.total)}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={e.pie} fixed>
          <Text>
            {titulo}: no es una proforma ni un comprobante de pago. Precios en
            soles con IGV al {preciosAl}, sujetos a stock y válidos hasta el{" "}
            {fechaCorta(datos.validaHasta)}. Antes de pagar, tu asesor te
            confirma por escrito el precio, el stock y la entrega. Paga solo a
            cuentas de GUIROSE.
            {datos.prueba
              ? " Documento de prueba: los precios son de ejemplo."
              : ""}{" "}
            {ficha ? `Ficha técnica: hoja 2. ` : ""}Fotos: hoja {hojaFotos}.
            Condiciones de GUIROSE: hoja {hojaTerminos}.
          </Text>
          <Text style={e.pieEmpresa}>
            {EMPRESA.razonSocial} - RUC {EMPRESA.ruc} - WhatsApp{" "}
            {EMPRESA.whatsapp}
            {EMPRESA.web ? ` - ${EMPRESA.web}` : ""} - {datos.codigo}
          </Text>
        </View>
        <Text
          style={e.numeroPagina}
          fixed
          render={({ pageNumber, totalPages }) =>
            `Página ${pageNumber} de ${totalPages}`
          }
        />
      </Page>

      {/* hoja 2: ficha técnica del motor */}
      {ficha && (
        <HojaFicha
          ficha={ficha}
          antesDelModelo={motor.titulo
            .split(datos.modelo)[0]
            .replace(/^Motor\s+/, "")}
          modelo={datos.modelo}
          codigo={datos.codigo}
          logo={logo}
          fotoMotor={fotoMotor}
          tituloPie={titulo}
        />
      )}

      {/* hoja 3: fotos de los accesorios, con el mismo número de la tabla */}
      <Page size="A4" style={e.pagina}>
        <View style={e.contenido}>
          <Cabecera
            logo={logo}
            titulo="Los accesorios de tu cotización"
            codigo={datos.codigo}
          />
          <View style={e.motorFoto} wrap={false}>
            {fotoMotor && (
              // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf no usa alt
              <Image src={fotoMotor} style={e.motorImagen} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={e.motorTitulo}>{limpiar(motor.titulo)}</Text>
              <Text style={e.motorDetalle}>{limpiar(motor.detalle)}</Text>
              <Text style={{ marginTop: 4, fontWeight: 600 }}>
                Aquí puedes ver los accesorios que llegan en tu compra.
              </Text>
            </View>
          </View>

          {agruparFilas(sistemas).map((fila) => (
            <View key={fila[0].sistema} style={e.filaSistemas}>
              {fila.map((g) => (
                <SeccionFotos
                  key={g.sistema}
                  romano={g.romano}
                  titulo={g.titulo}
                  lineas={g.lineas}
                  fotoLinea={fotoLinea}
                />
              ))}
            </View>
          ))}

          {incluidos.length > 0 && (
            <View style={e.filaSistemas}>
              <SeccionFotos
                romano="+"
                titulo="Incluido con el motor, sin costo"
                lineas={incluidos}
                fotoLinea={fotoLinea}
              />
            </View>
          )}
        </View>
        <PieCorto titulo={titulo} />
        <Text
          style={e.numeroPagina}
          fixed
          render={({ pageNumber, totalPages }) =>
            `Página ${pageNumber} de ${totalPages}`
          }
        />
      </Page>

      {/* hoja 4: términos de GUIROSE */}
      <Page size="A4" style={e.pagina}>
        <View style={e.contenido}>
          <Cabecera
            logo={logo}
            titulo="Términos y condiciones de GUIROSE"
            codigo={datos.codigo}
          />
          {puntosTerminos(diasValidez).map((p, i) => (
            <View key={p.titulo} style={e.punto} wrap={false}>
              <View style={[e.puntoNumero, e.insignia]}>
                <Text style={[e.insigniaTexto, { fontSize: 8 }]}>{i + 1}</Text>
              </View>
              <View style={e.puntoCuerpo}>
                <Text style={e.puntoTitulo}>{p.titulo}</Text>
                <Text style={e.puntoTexto}>{p.texto}</Text>
                {i + 1 === PUNTO_CON_TABLA && (
                  <View style={e.tabla}>
                    {[TABLA_GARANTIA.encabezados, ...TABLA_GARANTIA.filas].map(
                      (celdas, f) => (
                        <View key={f} style={e.tablaFila}>
                          {celdas.map((c) => (
                            <Text
                              key={c}
                              style={[
                                e.tablaCelda,
                                f === 0 ? e.tablaCabecera : {},
                              ]}
                            >
                              {c}
                            </Text>
                          ))}
                        </View>
                      ),
                    )}
                  </View>
                )}
              </View>
            </View>
          ))}
        </View>
        <PieCorto titulo={titulo} />
        <Text
          style={e.numeroPagina}
          fixed
          render={({ pageNumber, totalPages }) =>
            `Página ${pageNumber} de ${totalPages}`
          }
        />
      </Page>
    </Document>
  );
}