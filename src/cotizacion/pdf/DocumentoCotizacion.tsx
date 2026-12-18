import {
  Document,
  Image,
  Page,
  StyleSheet,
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

// colores de la web
const MARINO = "#082B4C";
const TEXTO = "#3D4F63";
const BORDE = "#DCEBFA";
const FONDO = "#F5FAFF";
const AMBAR = "#7A4F00";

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
  // hojas 2 y 3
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
  const nombre = limpiar(quitarAviso(linea.nombre));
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

  // cada incluido lleva su número, el mismo de su foto en la hoja 2
  const textoIncluidos = enLista(
    incluidos.map(
      (l) =>
        `${l.n} ${limpiar(nombreSinAviso(l.nombre))}${l.cantidad && l.cantidad > 1 ? ` (${l.cantidad})` : ""}`,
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
                {textoIncluidos}. Sus fotos están en la hoja 2.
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
            Fotos: hoja 2. Condiciones de GUIROSE: hoja 3.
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

      {/* hoja 2: fotos de los accesorios, con el mismo número de la tabla */}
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

      {/* hoja 3: términos de GUIROSE */}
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