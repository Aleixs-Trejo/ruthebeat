import * as Tone from 'tone';
import { codificarWav } from '../lib/grabacion';
import { audibles, mezclarPistas, type Proyecto } from '../lib/proyecto';
import { leerAudio } from '../repositories/proyectos';
import { cargarAudio } from './pista';

export const canalesDe = (buffer: AudioBuffer) => Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, i) => buffer.getChannelData(i));

export const aWav = (canales: Float32Array[], frecuencia: number) => new Blob([codificarWav(canales, frecuencia)], { type: 'audio/wav' });

export const cargarPistas = async (proyecto: Proyecto, cache = new Map<string, AudioBuffer>()) => {
  for (const { id } of proyecto.pistas) {
    if (cache.has(id)) continue;
    const audio = await leerAudio(id);
    if (!audio) throw new Error('Falta el audio de una pista.');
    cache.set(id, await cargarAudio(audio));
  }
  return cache;
};

// null cuando no hay pistas que mezclar. completa: las que no suenan también cuentan para la duración.
// solo: deja sonar únicamente esa pista, con el mismo largo y la misma ubicación que en la mezcla.
export const mezclaDe = (proyecto: Proyecto, buffers: Map<string, AudioBuffer>, completa = false, solo?: string) => {
  const suenan = audibles(proyecto.pistas).filter(p => !solo || p.id === solo);
  const contexto = Tone.getContext();
  const canales = mezclarPistas(
    (completa ? proyecto.pistas : suenan).map(p => ({ canales: canalesDe(buffers.get(p.id)!), volumen: suenan.includes(p) ? (p.volumen * (proyecto.volumen ?? 100)) / 100 : 0, desfase: p.desfase, paneo: p.paneo })),
    contexto.sampleRate,
  );
  if (!canales) return null;
  const buffer = contexto.createBuffer(2, canales[0]!.length, contexto.sampleRate);
  canales.forEach((canal, i) => buffer.getChannelData(i).set(canal));
  return buffer;
};
