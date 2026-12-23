const ANCHO_HOJA = 1400; // píxeles: alcanza para leer con la hoja ampliada
const ESPERA_MAXIMA_MS = 20_000;

export async function dibujarPdf(archivo: Blob): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const obrero = new Worker(
    new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url),
    { type: "module" },
  );
  // si el lector no carga o se demora demasiado, se avisa en vez de esperar para siempre
  const falla = new Promise<never>((_, rechazar) => {
    obrero.addEventListener("error", () =>
      rechazar(new Error("No cargó el lector de PDF")),
    );
    setTimeout(
      () => rechazar(new Error("El lector de PDF tardó demasiado")),
      ESPERA_MAXIMA_MS,
    );
  });
  falla.catch(() => {});

  const trabajo = pdfjs.PDFWorker.create({ port: obrero });
  const tarea = pdfjs.getDocument({
    data: new Uint8Array(await archivo.arrayBuffer()),
    worker: trabajo,
  });
  const hojas: string[] = [];
  try {
    const documento = await Promise.race([tarea.promise, falla]);
    for (let n = 1; n <= documento.numPages; n++) {
      const hoja = await documento.getPage(n);
      const escala = ANCHO_HOJA / hoja.getViewport({ scale: 1 }).width;
      const vista = hoja.getViewport({ scale: escala });
      const lienzo = document.createElement("canvas");
      lienzo.width = Math.round(vista.width);
      lienzo.height = Math.round(vista.height);
      await hoja.render({ canvas: lienzo, viewport: vista }).promise;
      const imagen = await new Promise<Blob | null>((listo) =>
        lienzo.toBlob(listo, "image/jpeg", 0.9),
      );
      // se vacía el lienzo: en celulares la memoria es poca
      lienzo.width = 0;
      if (!imagen) throw new Error("No se pudo dibujar la hoja");
      hojas.push(URL.createObjectURL(imagen));
    }
    return hojas;
  } catch (error) {
    hojas.forEach((h) => URL.revokeObjectURL(h));
    throw error;
  } finally {
    trabajo.destroy();
    obrero.terminate();
  }
}