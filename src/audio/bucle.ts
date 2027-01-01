import * as Tone from 'tone';
import type { IdInstrumento } from '../lib/instrumentos';
import { conCola } from '../lib/cancion';
import { nombreNota } from '../lib/piano';
import { normalizar, type Pista } from '../lib/proyecto';
import { duracionDe, notasDe } from '../lib/secuencia';
import { crearInstrumento, type Instrumento } from './instrumentos';
import { activarAudio } from './motor';
import { ahora, fijarVolumenPista, puntoDePista, sonarPista } from './pista';
import { enTurno, generar } from './render';

// Genera el audio de la secuencia. Se guarda para pausar y saltar sin volver a generarlo.
export const prepararBucle = async (pista: Pista, bpm: number, swing: number, vigente?: () => boolean) => {
  await activarAudio();
  const secuencia = pista.secuencia!;
  const vuelta = duracionDe(secuencia, bpm);
  const notas = notasDe(secuencia, pista.origen as 'teclado' | 'bateria', bpm, swing);
  const { canales, frecuencia } = await generar({ ...pista, notas }, bpm, vuelta, vigente);
  const largo = Math.round(vuelta * frecuencia);
  const dobles = normalizar(canales.map(canal => conCola(canal, largo)));
  const buffer = Tone.getContext().createBuffer(2, largo * 2, frecuencia);
  dobles.forEach((canal, i) => buffer.getChannelData(i).set(canal));
  return { buffer, vuelta };
};

// Repite desde un punto (de 0 a 1). Devuelve cómo detenerlo, por dónde va y cuándo empezó la vuelta.
export const sonarDesde = ({ buffer, vuelta }: Awaited<ReturnType<typeof prepararBucle>>, desde: number) => {
  fijarVolumenPista(100);
  const inicio = desde * vuelta;
  const cuando = ahora() + 0.05;
  const detener = sonarPista(buffer, inicio, { inicio: vuelta, fin: vuelta * 2 }, true, cuando, () => {});
  return { detener, ancla: cuando - inicio, posicion: () => ((inicio + Math.max(0, ahora() - cuando)) % vuelta) / vuelta };
};

let muestra: { id: IdInstrumento; instrumento: Promise<Instrumento> } | undefined;

// La nota que se oye al marcarla en la cuadrícula, sin efectos.
export const sonarNota = async (id: IdInstrumento, midi: number, fuerza = 1) => {
  await activarAudio();
  if (muestra?.id !== id) {
    void muestra?.instrumento.then(i => i.dispose());
    muestra = { id, instrumento: enTurno(async () => (await crearInstrumento(id)).connect(puntoDePista())) };
  }
  (await muestra.instrumento).triggerAttackRelease(nombreNota(midi), 0.4, undefined, fuerza);
};
