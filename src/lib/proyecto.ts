import type { Kit } from './bateria';
import type { EstadoEfectos } from './efectos';
import type { IdInstrumento } from './instrumentos';
import type { Nota } from './notas';

export const PISTAS_MAXIMAS = 8;

export interface Pista {
  id: string;
  nombre: string;
  origen: 'teclado' | 'bateria' | 'archivo';
  volumen: number;
  silenciada: boolean;
  sola: boolean;
  // Milisegundos; positivo atrasa la pista.
  desfase: number;
  // Solo en las pistas de notas: el audio se genera a partir de ellas.
  notas?: Nota[];
  ajuste?: number;
  instrumento?: IdInstrumento;
  kit?: Kit['id'];
  efectos?: EstadoEfectos;
}

export interface Proyecto {
  id: string;
  nombre: string;
  bpm: number | null;
  modificado: number;
  pistas: Pista[];
}

export const nuevoProyecto = (nombre: string, ahora: number): Proyecto => ({
  id: crypto.randomUUID(),
  nombre: nombre.trim() || 'Mi canción',
  bpm: null,
  modificado: ahora,
  pistas: [],
});

export const audibles = <T extends Pick<Pista, 'silenciada' | 'sola'>>(pistas: T[]) => {
  const haySolas = pistas.some(p => p.sola && !p.silenciada);
  return pistas.filter(p => !p.silenciada && (!haySolas || p.sola));
};

export const mezclarPistas = (pistas: { canales: Float32Array[]; volumen: number; desfase: number }[], frecuencia: number) => {
  if (!pistas.length) return null;
  const desfases = pistas.map(p => Math.round((p.desfase / 1000) * frecuencia));
  const largo = Math.max(1, ...pistas.map((p, i) => p.canales[0]!.length + desfases[i]!));
  const mezcla = [new Float32Array(largo), new Float32Array(largo)];
  pistas.forEach(({ canales, volumen }, i) => {
    mezcla.forEach((salida, c) => {
      const canal = canales[c] ?? canales[0]!;
      const desfase = desfases[i]!;
      for (let n = Math.max(0, desfase); n < canal.length + desfase; n++) salida[n]! += canal[n - desfase]! * (volumen / 100);
    });
  });
  let maximo = 1;
  for (const canal of mezcla) for (const muestra of canal) maximo = Math.max(maximo, Math.abs(muestra));
  if (maximo > 1) for (const canal of mezcla) canal.forEach((m, i) => (canal[i] = m / maximo));
  return mezcla;
};

export const alinear = (canales: Float32Array[], adelanto: number) => canales.map(c => c.slice(adelanto));

// Índices de muestra. El silencio inicial conserva la posición de la toma respecto de las demás pistas.
export const recortarEnSitio = (canales: Float32Array[], desde: number, hasta: number) => canales.map(c => c.slice(0, hasta).fill(0, 0, desde));
