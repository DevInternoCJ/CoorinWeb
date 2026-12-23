// Arma un .zip por partes: cada archivo se comprime conforme se escribe (la compresión corre fuera
// del hilo de la pantalla) y nunca se junta todo el contenido en un solo arreglo.

const LIMITE_ZIP = 0xffffffff; // 4 GB, el máximo del formato sin ZIP64.

const TABLA_CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

const actualizarCrc = (crc, bytes) => {
  let c = crc;
  for (let i = 0; i < bytes.length; i++) c = TABLA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return c;
};

const encabezado = (campos) => {
  const bytes = new Uint8Array(campos.reduce((suma, [largo]) => suma + largo, 0));
  const vista = new DataView(bytes.buffer);
  let posicion = 0;
  campos.forEach(([largo, valor]) => {
    if (largo === 4) vista.setUint32(posicion, valor, true);
    else vista.setUint16(posicion, valor, true);
    posicion += largo;
  });
  return bytes;
};

export const crearZip = () => {
  const codificador = new TextEncoder();
  const partes = [];
  const directorio = [];
  let posicion = 0;

  const agregarParte = (parte, largo) => {
    partes.push(parte);
    posicion += largo;
    if (posicion > LIMITE_ZIP) throw new Error("El archivo rebasa los 4 GB que admite Excel. Divide la consulta.");
  };

  return {
    /** Abre un archivo del zip; se escribe con `escribir(texto)` y se termina con `cerrar()`. */
    abrir(ruta) {
      const nombre = codificador.encode(ruta);
      const compresor = new CompressionStream("deflate-raw");
      const escritor = compresor.writable.getWriter();
      const comprimido = new Response(compresor.readable).blob();
      // Si falla la escritura, el error se informa en `escribir` o `cerrar`.
      comprimido.catch(() => {});
      let crc = 0xffffffff;
      let original = 0;

      return {
        async escribir(texto) {
          const bytes = codificador.encode(texto);
          crc = actualizarCrc(crc, bytes);
          original += bytes.length;
          if (original > LIMITE_ZIP) throw new Error("La hoja rebasa los 4 GB que admite Excel. Divide la consulta.");
          await escritor.ready;
          escritor.write(bytes).catch(() => {});
        },
        async cerrar() {
          await escritor.close();
          const datos = await comprimido;
          // Versión 2.0, nombres UTF-8, método deflate y fecha fija (1980-01-01).
          const comunes = [[2, 20], [2, 0x0800], [2, 8], [2, 0], [2, 0x21], [4, (crc ^ 0xffffffff) >>> 0], [4, datos.size], [4, original], [2, nombre.length], [2, 0]];
          const inicio = posicion;
          const local = encabezado([[4, 0x04034b50], ...comunes]);
          agregarParte(local, local.length);
          agregarParte(nombre, nombre.length);
          agregarParte(datos, datos.size);
          directorio.push(encabezado([[4, 0x02014b50], [2, 20], ...comunes, [2, 0], [2, 0], [2, 0], [4, 0], [4, inicio]]), nombre);
        },
      };
    },

    async agregar(ruta, texto) {
      const archivo = this.abrir(ruta);
      await archivo.escribir(texto);
      await archivo.cerrar();
    },

    terminar(tipo) {
      const archivos = directorio.length / 2;
      const largo = directorio.reduce((suma, parte) => suma + parte.length, 0);
      const cierre = encabezado([[4, 0x06054b50], [2, 0], [2, 0], [2, archivos], [2, archivos], [4, largo], [4, posicion], [2, 0]]);
      return new Blob([...partes, ...directorio, cierre], { type: tipo });
    },
  };
};
