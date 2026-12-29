export const DURACION_MAXIMA = 300;
export const RECORTE_MINIMO = 0.5;

const dos = (n: number) => String(n).padStart(2, '0');

export const nombrePorDefecto = (fecha: Date) =>
  `ruthebeat-${fecha.getFullYear()}${dos(fecha.getMonth() + 1)}${dos(fecha.getDate())}${dos(fecha.getHours())}${dos(fecha.getMinutes())}`;

export const limpiarNombre = (nombre: string, porDefecto: string) =>
  nombre.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim().slice(0, 100).replace(/[. ]+$/, '') || porDefecto;

export const moverInicio = (inicio: number, fin: number) => Math.max(0, Math.min(inicio, fin - RECORTE_MINIMO));
export const moverFin = (fin: number, inicio: number, duracion: number) => Math.min(duracion, Math.max(fin, inicio + RECORTE_MINIMO));

export const reloj = (segundos: number) => `${Math.floor(segundos / 60)}:${dos(Math.floor(segundos % 60))}`;

export const picos = (canales: Float32Array[], cantidad: number) => {
  const largo = canales[0]!.length;
  return Array.from({ length: cantidad }, (_, i) => {
    let maximo = 0;
    const hasta = Math.floor(((i + 1) * largo) / cantidad);
    for (const canal of canales) {
      for (let j = Math.floor((i * largo) / cantidad); j < hasta; j++) maximo = Math.max(maximo, Math.abs(canal[j]!));
    }
    return Math.min(1, maximo);
  });
};

export const aEntero = (muestra: number) => {
  const acotada = Math.min(1, Math.max(-1, muestra));
  return Math.trunc(acotada < 0 ? acotada * 32768 : acotada * 32767);
};

export const codificarWav = (canales: Float32Array[], frecuencia: number) => {
  const bytesPorMuestra = canales.length * 2;
  const datos = canales[0]!.length * bytesPorMuestra;
  const vista = new DataView(new ArrayBuffer(44 + datos));
  const texto = (posicion: number, valor: string) => [...valor].forEach((c, i) => vista.setUint8(posicion + i, c.charCodeAt(0)));

  texto(0, 'RIFF');
  vista.setUint32(4, 36 + datos, true);
  texto(8, 'WAVE');
  texto(12, 'fmt ');
  vista.setUint32(16, 16, true);
  vista.setUint16(20, 1, true);
  vista.setUint16(22, canales.length, true);
  vista.setUint32(24, frecuencia, true);
  vista.setUint32(28, frecuencia * bytesPorMuestra, true);
  vista.setUint16(32, bytesPorMuestra, true);
  vista.setUint16(34, 16, true);
  texto(36, 'data');
  vista.setUint32(40, datos, true);

  let posicion = 44;
  for (let i = 0; i < canales[0]!.length; i++) {
    for (const canal of canales) {
      vista.setInt16(posicion, aEntero(canal[i]!), true);
      posicion += 2;
    }
  }
  return vista.buffer;
};

// Posiciones en píxeles dentro de la onda. El tirador de la línea de tiempo ocupa la franja superior.
export const queAgarra = (x: number, y: number, marcas: { inicio: number; fin: number; posicion: number }) => {
  if (y <= 20 && Math.abs(x - marcas.posicion) <= 22) return 'posicion';
  const aInicio = Math.abs(x - marcas.inicio);
  const aFin = Math.abs(x - marcas.fin);
  if (Math.min(aInicio, aFin) > 22) return 'posicion';
  return aInicio <= aFin ? 'inicio' : 'fin';
};
