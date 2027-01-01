// Varios .ruthebeat seguidos: firma y, por cada proyecto, su largo y su archivo.
const FIRMA = [82, 84, 72, 82]; // "RTHR"
const PLAZO = 7 * 86_400_000;

export const juntar = (archivos: Uint8Array<ArrayBuffer>[]): BlobPart[] => [
  new Uint8Array(FIRMA),
  ...archivos.flatMap(archivo => {
    const largo = new Uint8Array(4);
    new DataView(largo.buffer).setUint32(0, archivo.length);
    return [largo, archivo];
  }),
];

export const esRespaldo = (bytes: Uint8Array) => FIRMA.every((b, i) => bytes[i] === b);

export const separar = (bytes: Uint8Array) => {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const archivos: Uint8Array[] = [];
  let en = FIRMA.length;
  while (en < bytes.length) {
    const fin = en + 4 + vista.getUint32(en);
    if (fin > bytes.length) throw new Error('Archivo no válido.');
    archivos.push(bytes.subarray(en + 4, fin));
    en = fin;
  }
  if (!esRespaldo(bytes) || !archivos.length) throw new Error('Archivo no válido.');
  return archivos;
};

// visto: desde cuándo la app conoce estos proyectos; vale mientras nunca se respaldó.
export const faltaRespaldo = (proyectos: { modificado: number }[], hecho: number | null, visto: number, ahora: number) =>
  proyectos.some(p => p.modificado > (hecho ?? 0)) && ahora - (hecho ?? visto) > PLAZO;
