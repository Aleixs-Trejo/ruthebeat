import * as Tone from 'tone';
import { DURACION_MAXIMA } from '../lib/grabacion';
import { puntoDeGrabacion } from './motor';

export interface Audio {
  canales: Float32Array[];
  frecuencia: number;
}

let capturando: (() => Audio) | undefined;

// Tone no expone el procesado de muestras, así que la mezcla pasa como stream a un contexto nativo.
// shortcut: ScriptProcessor está obsoleto, pero captura sin pérdida y sin HTTPS; pasar a AudioWorklet si algún navegador lo retira.
export const iniciarCaptura = async (alAvanzar: (segundos: number) => void, alLlegarAlLimite: () => void) => {
  const contexto = Tone.getContext();
  // Se crea antes de cualquier espera para no perder el gesto del usuario (iOS).
  const captura = new AudioContext({ sampleRate: contexto.sampleRate });
  await Promise.all([Tone.start(), captura.resume()]);

  const origen = puntoDeGrabacion();
  const destino = contexto.createMediaStreamDestination();
  Tone.connect(origen, destino);
  const fuente = captura.createMediaStreamSource(destino.stream);
  const procesador = captura.createScriptProcessor(4096, 2, 2);
  const bloques: Float32Array[][] = [[], []];
  const frecuencia = captura.sampleRate;
  let muestras = 0;

  procesador.onaudioprocess = ({ inputBuffer }) => {
    if (muestras >= DURACION_MAXIMA * frecuencia) return;
    bloques.forEach((canal, i) => canal.push(new Float32Array(inputBuffer.getChannelData(i))));
    muestras += inputBuffer.length;
    alAvanzar(muestras / frecuencia);
    if (muestras >= DURACION_MAXIMA * frecuencia) alLlegarAlLimite();
  };

  // Solo procesa si está conectado a una salida; como no escribe en ella, no suena.
  fuente.connect(procesador);
  procesador.connect(captura.destination);

  capturando = () => {
    procesador.onaudioprocess = null;
    Tone.disconnect(origen, destino);
    void captura.close();
    const canales = bloques.map(partes => {
      const canal = new Float32Array(muestras);
      partes.reduce((desde, parte) => (canal.set(parte, desde), desde + parte.length), 0);
      return canal;
    });
    return { canales, frecuencia };
  };
};

export const detenerCaptura = () => {
  const audio = capturando?.();
  capturando = undefined;
  return audio;
};

// Copiar minutos de audio en cada salto de la línea de tiempo trabaría el arrastre.
const buffers = new WeakMap<Audio, AudioBuffer>();

const aBuffer = (audio: Audio) => {
  let buffer = buffers.get(audio);
  if (!buffer) {
    buffer = Tone.getContext().createBuffer(audio.canales.length, audio.canales[0]!.length, audio.frecuencia);
    audio.canales.forEach((canal, i) => buffer!.getChannelData(i).set(canal));
    buffers.set(audio, buffer);
  }
  return buffer;
};

// Devuelve cómo detenerlo y por qué segundo va.
export const escuchar = (audio: Audio, desde: number, hasta: number, alTerminar: () => void) => {
  const contexto = Tone.getContext();
  const fuente = contexto.createBufferSource();
  fuente.buffer = aBuffer(audio);
  Tone.connect(fuente, contexto.rawContext.destination);
  fuente.onended = alTerminar;
  fuente.start(0, desde, hasta - desde);
  const empezo = contexto.currentTime;
  return {
    posicion: () => Math.min(hasta, desde + contexto.currentTime - empezo),
    detener: () => {
      fuente.onended = null;
      fuente.stop();
    },
  };
};
