import * as Tone from 'tone';
import { DURACION_MAXIMA } from '../lib/grabacion';
import { puntoDeGrabacion } from './motor';
import { puntoDePista } from './pista';
import { retenerPantalla } from './vigilia';
import type { Nota } from '../lib/notas';

export interface Audio {
  canales: Float32Array[];
  // La pista base va aparte para poder exportar con o sin ella.
  pista?: Float32Array[];
  frecuencia: number;
  // Muestra en la que cae el primer tiempo: la captura empieza un poco antes.
  cero: number;
  notas?: Nota[];
}

let capturando: (() => Audio) | undefined;

// Tone no expone el procesado de muestras, así que el audio pasa como stream a un contexto nativo.
// shortcut: ScriptProcessor está obsoleto, pero captura sin pérdida y sin HTTPS; pasar a AudioWorklet si algún navegador lo retira.
export const prepararCaptura = async (conPista: boolean, alAvanzar: (segundos: number) => void, alLlegarAlLimite: () => void) => {
  const contexto = Tone.getContext();
  // Se crea antes de cualquier espera para no perder el gesto del usuario (iOS).
  const captura = new AudioContext({ sampleRate: contexto.sampleRate });
  await Promise.all([Tone.start(), captura.resume()]);

  // Un solo procesador con todos los canales (teclado, pista y marca) para que salgan sincronizados.
  const union = captura.createChannelMerger(6);
  // La marca no suena: solo señala el primer tiempo por el mismo camino que el audio.
  const marca = contexto.createGain();
  const desconectar = [puntoDeGrabacion(), puntoDePista(), marca].map((origen, n) => {
    const destino = contexto.createMediaStreamDestination();
    Tone.connect(origen, destino);
    const division = captura.createChannelSplitter(2);
    captura.createMediaStreamSource(destino.stream).connect(division);
    division.connect(union, 0, n * 2);
    division.connect(union, 1, n * 2 + 1);
    return () => Tone.disconnect(origen, destino);
  });
  const procesador = captura.createScriptProcessor(4096, 6, 2);
  const bloques: Float32Array[][] = [[], [], [], [], [], []];
  const frecuencia = captura.sampleRate;
  let muestras = 0;
  let activa = false;

  procesador.onaudioprocess = ({ inputBuffer }) => {
    if (!activa || muestras >= DURACION_MAXIMA * frecuencia) return;
    bloques.forEach((canal, i) => canal.push(new Float32Array(inputBuffer.getChannelData(i))));
    muestras += inputBuffer.length;
    alAvanzar(muestras / frecuencia);
    if (muestras >= DURACION_MAXIMA * frecuencia) alLlegarAlLimite();
  };

  // Solo procesa si está conectado a una salida; como no escribe en ella, no suena.
  union.connect(procesador);
  procesador.connect(captura.destination);

  const soltar = retenerPantalla();
  capturando = () => {
    soltar();
    procesador.onaudioprocess = null;
    desconectar.forEach(cortar => cortar());
    void captura.close();
    const canales = bloques.map(partes => {
      const canal = new Float32Array(muestras);
      partes.reduce((desde, parte) => (canal.set(parte, desde), desde + parte.length), 0);
      return canal;
    });
    const cero = Math.max(0, canales[4]!.findIndex(m => m > 0.5));
    return { canales: canales.slice(0, 2), pista: conPista ? canales.slice(2, 4) : undefined, frecuencia, cero };
  };

  return {
    grabar: () => (activa = true),
    marcar: (cuando: number) => {
      const senal = contexto.createConstantSource();
      Tone.connect(senal, marca);
      senal.start(cuando);
      senal.stop(cuando + 0.05);
    },
  };
};

export const detenerCaptura = () => {
  const audio = capturando?.();
  capturando = undefined;
  return audio;
};

// Copiar minutos de audio en cada salto de la línea de tiempo trabaría el arrastre.
const buffers = new WeakMap<Pick<Audio, 'canales' | 'frecuencia'>, AudioBuffer>();

const aBuffer = (audio: Pick<Audio, 'canales' | 'frecuencia'>) => {
  let buffer = buffers.get(audio);
  if (!buffer) {
    buffer = Tone.getContext().createBuffer(audio.canales.length, audio.canales[0]!.length, audio.frecuencia);
    audio.canales.forEach((canal, i) => buffer!.getChannelData(i).set(canal));
    buffers.set(audio, buffer);
  }
  return buffer;
};

// Devuelve cómo detenerlo y por qué segundo va.
export const escuchar = (audio: Pick<Audio, 'canales' | 'frecuencia'>, desde: number, hasta: number, alTerminar: () => void) => {
  const contexto = Tone.getContext();
  const fuente = contexto.createBufferSource();
  fuente.buffer = aBuffer(audio);
  Tone.connect(fuente, contexto.rawContext.destination);
  const soltar = retenerPantalla();
  fuente.onended = () => {
    soltar();
    alTerminar();
  };
  fuente.start(0, desde, hasta - desde);
  const empezo = contexto.currentTime;
  return {
    posicion: () => Math.min(hasta, desde + contexto.currentTime - empezo),
    detener: () => {
      soltar();
      fuente.onended = null;
      fuente.stop();
    },
  };
};
