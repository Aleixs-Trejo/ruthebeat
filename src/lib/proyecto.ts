import type { Paso, Punto } from './automacion';
import type { Kit } from './bateria';
import type { Mapa } from './compas';
import type { EstadoEfectos } from './efectos';
import type { IdInstrumento } from './instrumentos';
import type { Nota } from './notas';
import type { Parte } from './secciones';
import type { Secuencia } from './secuencia';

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
  // El BPM con el que se ajustó: cambiar el del proyecto no mueve la toma.
  bpmAjuste?: number;
  instrumento?: IdInstrumento;
  kit?: Kit['id'];
  efectos?: EstadoEfectos;
  // De -100 (izquierda) a 100 (derecha).
  paneo?: number;
  // Automatización: si hay puntos, reemplazan al volumen y al paneo.
  puntos?: Punto[];
  // Pista escrita en la cuadrícula: sus notas se derivan de aquí.
  secuencia?: Secuencia;
}

export interface Proyecto {
  id: string;
  nombre: string;
  bpm: number | null;
  modificado: number;
  // 0 a 100; sin valor, sin swing y a volumen completo.
  swing?: number;
  volumen?: number;
  // Sin él, todo en 4/4.
  compas?: Mapa;
  partes?: Parte[];
  pistas: Pista[];
}

export const nuevoProyecto = (nombre: string, ahora: number): Proyecto => ({
  id: crypto.randomUUID(),
  nombre: nombre.trim() || 'Mi canción',
  bpm: null,
  modificado: ahora,
  pistas: [],
});

// Si algo pasa del tope, baja todo por igual en lugar de recortar.
export const normalizar = (canales: Float32Array[]) => {
  let maximo = 1;
  // Con índices: son millones de muestras, y for...of o forEach tardan diez veces más.
  for (const canal of canales) for (let i = 0; i < canal.length; i++) if (Math.abs(canal[i]!) > maximo) maximo = Math.abs(canal[i]!);
  if (maximo > 1) for (const canal of canales) for (let i = 0; i < canal.length; i++) canal[i]! /= maximo;
  return canales;
};

// Devuelve copias: la mezcla que se escucha no cambia.
export const fundir = (canales: Float32Array[], frecuencia: number, entrada: number, salida: number) => {
  // La cola muda del final no cuenta: el fundido caería en silencio.
  let largo = canales[0]!.length;
  while (largo && canales.every(c => Math.abs(c[largo - 1]!) < 0.001)) largo--;
  return canales.map(original => {
    const canal = original.slice();
    const suben = Math.min(largo, Math.round(entrada * frecuencia));
    const bajan = Math.min(largo, Math.round(salida * frecuencia));
    for (let i = 0; i < suben; i++) canal[i]! *= i / suben;
    for (let i = 0; i < bajan; i++) canal[largo - 1 - i]! *= i / bajan;
    return canal;
  });
};

// Limitador: solo baja el volumen alrededor de los picos que pasan del máximo; el resto queda igual.
export const limitar = (canales: Float32Array[], frecuencia: number) => {
  const largo = canales[0]!.length;
  const ganancia = new Float32Array(largo).fill(1);
  for (const canal of canales) for (let i = 0; i < largo; i++) if (Math.abs(canal[i]!) * ganancia[i]! > 1) ganancia[i] = 1 / Math.abs(canal[i]!);
  // Rampas: baja en 5 ms antes del pico (sin chasquido) y se recupera en 100 ms.
  const baja = 1 / (frecuencia * 0.005);
  const sube = 1 / (frecuencia * 0.1);
  for (let i = largo - 2; i >= 0; i--) ganancia[i] = Math.min(ganancia[i]!, ganancia[i + 1]! + baja);
  for (let i = 1; i < largo; i++) ganancia[i] = Math.min(ganancia[i]!, ganancia[i - 1]! + sube);
  for (const canal of canales) for (let i = 0; i < largo; i++) canal[i]! *= ganancia[i]!;
  return canales;
};

export const audibles = <T extends Pick<Pista, 'silenciada' | 'sola'>>(pistas: T[]) => {
  const haySolas = pistas.some(p => p.sola && !p.silenciada);
  return pistas.filter(p => !p.silenciada && (!haySolas || p.sola));
};

export const mezclarPistas = (pistas: { canales: Float32Array[]; volumen: number; desfase: number; paneo?: number; curva?: Paso[] }[], frecuencia: number) => {
  if (!pistas.length) return null;
  const desfases = pistas.map(p => Math.round((p.desfase / 1000) * frecuencia));
  const largo = Math.max(1, ...pistas.map((p, i) => p.canales[0]!.length + desfases[i]!));
  const mezcla = [new Float32Array(largo), new Float32Array(largo)];
  pistas.forEach(({ canales, volumen, paneo = 0, curva }, i) => {
    mezcla.forEach((salida, c) => {
      const canal = canales[c] ?? canales[0]!;
      const desfase = desfases[i]!;
      // Balance: al llevarla a un lado, el otro baja.
      const lado = (p: number) => Math.min(1, c ? 1 + p / 100 : 1 - p / 100);
      const fin = canal.length + desfase;
      // La curva va en tiempos de la canción: no se mueve con el desfase de la pista.
      const pasos = curva ?? [{ en: 0, volumen: 100, paneo }];
      for (let k = -1; k < pasos.length; k++) {
        const a = pasos[Math.max(0, k)]!;
        const b = pasos[Math.min(pasos.length - 1, k + 1)]!;
        const desde = Math.max(0, desfase, k < 0 ? 0 : a.en);
        const hasta = Math.min(fin, k === pasos.length - 1 ? fin : b.en);
        let ganancia = (volumen / 100) * (a.volumen / 100) * lado(a.paneo);
        const final = (volumen / 100) * (b.volumen / 100) * lado(b.paneo);
        const sube = b.en > a.en ? (final - ganancia) / (b.en - a.en) : 0;
        ganancia += sube * Math.max(0, desde - a.en);
        for (let n = desde; n < hasta; n++, ganancia += sube) salida[n]! += canal[n - desfase]! * ganancia;
      }
    });
  });
  return limitar(mezcla, frecuencia);
};

export const alinear = (canales: Float32Array[], adelanto: number) => canales.map(c => c.slice(adelanto));

// Índices de muestra. El silencio inicial conserva la posición de la toma respecto de las demás pistas.
export const recortarEnSitio = (canales: Float32Array[], desde: number, hasta: number) => canales.map(c => c.slice(0, hasta).fill(0, 0, desde));

// De una pista guardada solo cambia lo generado; si ya no está (se borró), no vuelve.
export const unirGeneradas = (guardadas: Pista[], generadas: { pista: Pista; nueva?: boolean }[]) => {
  const lista = [...guardadas];
  const escritas: string[] = [];
  for (const { pista, nueva } of generadas) {
    const i = lista.findIndex(p => p.id === pista.id);
    const { nombre, secuencia, notas, instrumento, kit, efectos } = pista;
    if (i >= 0) lista[i] = { ...lista[i]!, nombre, secuencia, notas, instrumento, kit, efectos };
    else if (nueva) lista.push(pista);
    else continue;
    escritas.push(pista.id);
  }
  return { lista, escritas };
};

// Cambia un elemento de lugar con su vecino; devuelve la misma lista si no hay a dónde.
export const moverEnLista = <T extends { id: string }>(lista: T[], id: string, paso: -1 | 1) => {
  const i = lista.findIndex(x => x.id === id);
  if (i < 0 || !lista[i + paso]) return lista;
  const nueva = [...lista];
  [nueva[i], nueva[i + paso]] = [nueva[i + paso]!, nueva[i]!];
  return nueva;
};
