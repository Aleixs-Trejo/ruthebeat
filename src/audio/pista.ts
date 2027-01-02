import * as Tone from 'tone';
import { clicsEntre, type Rejilla, type Tramo } from '../lib/pista';
import { retenerPantalla } from './vigilia';

// La pista y el metrónomo van directo a la salida: no pasan por el volumen ni los efectos del teclado.
let salida: GainNode | undefined;

export const puntoDePista = () => {
  if (!salida) {
    const contexto = Tone.getContext();
    salida = contexto.createGain();
    Tone.connect(salida, contexto.rawContext.destination);
  }
  return salida;
};

export const fijarVolumenPista = (volumen: number) => (puntoDePista().gain.value = volumen / 100);

// El reloj de la pantalla: mientras se genera audio, el contexto global es otro.
let pantalla: ReturnType<typeof Tone.getContext> | undefined;

export const ahora = () => {
  const contexto = Tone.getContext();
  if (!contexto.isOffline) pantalla = contexto;
  return (pantalla ?? contexto).currentTime;
};

export const cargarAudio = async (archivo: Blob) => Tone.getContext().decodeAudioData(await archivo.arrayBuffer());

// Un bucle no puede terminar después del audio: se completa con silencio.
export const alargar = (buffer: AudioBuffer, segundos: number) => {
  const largo = Math.round(segundos * buffer.sampleRate);
  if (largo <= buffer.length) return buffer;
  const nuevo = Tone.getContext().createBuffer(buffer.numberOfChannels, largo, buffer.sampleRate);
  for (let i = 0; i < buffer.numberOfChannels; i++) nuevo.getChannelData(i).set(buffer.getChannelData(i));
  return nuevo;
};

// Devuelve cómo detenerla.
export const sonarPista = (buffer: AudioBuffer, desde: number, { inicio, fin }: Tramo, repite: boolean, cuando: number, alTerminar: () => void) => {
  const fuente = Tone.getContext().createBufferSource();
  fuente.buffer = buffer;
  if (repite) Object.assign(fuente, { loop: true, loopStart: inicio, loopEnd: fin });
  Tone.connect(fuente, puntoDePista());
  const soltar = retenerPantalla();
  fuente.onended = () => {
    soltar();
    alTerminar();
  };
  if (repite) fuente.start(cuando, desde);
  else fuente.start(cuando, desde, fin - desde);
  return () => {
    soltar();
    fuente.onended = null;
    fuente.stop();
  };
};

// Más lento sin bajar el tono: repite trocitos, puede sonar algo granulado.
export const sonarLento = (buffer: AudioBuffer, desde: number, hasta: number, velocidad: number, cuando: number) => {
  const fuente = new Tone.GrainPlayer({ url: new Tone.ToneAudioBuffer(buffer), grainSize: 0.12, overlap: 0.06 });
  fuente.playbackRate = velocidad;
  Tone.connect(fuente, puntoDePista());
  fuente.start(cuando, desde);
  fuente.stop(cuando + (hasta - desde) / velocidad);
  const soltar = retenerPantalla();
  return () => {
    soltar();
    fuente.dispose();
  };
};

export const clic = (cuando: number, acento: boolean) => {
  const contexto = Tone.getContext();
  const tono = contexto.createOscillator();
  const volumen = contexto.createGain();
  tono.frequency.value = acento ? 1760 : 1175;
  volumen.gain.setValueAtTime(0.35, cuando);
  volumen.gain.exponentialRampToValueAtTime(0.001, cuando + 0.05);
  Tone.connect(tono, volumen);
  Tone.connect(volumen, contexto.rawContext.destination);
  tono.start(cuando);
  tono.stop(cuando + 0.06);
  return () => volumen.disconnect();
};

export const iniciarMetronomo = (rejilla: Rejilla, ancla: number) => iniciarClics((desde, hasta) => clicsEntre(desde, hasta, rejilla), ancla);

// entre: los clics de un tramo, en segundos desde el ancla.
export const iniciarClics = (entre: (desde: number, hasta: number) => { en: number; acento: boolean }[], ancla: number) => {
  const programados: (() => void)[] = [];
  let hecho = Math.max(0, ahora() - ancla);
  // Se programa con poca anticipación para poder detenerlo al instante.
  const programar = () => {
    const hasta = ahora() + 0.2 - ancla;
    if (hasta < hecho) return;
    for (const { en, acento } of entre(hecho, hasta)) programados.push(clic(ancla + en, acento));
    programados.splice(0, programados.length - 8);
    hecho = hasta + 0.0001;
  };
  programar();
  const reloj = setInterval(programar, 50);
  const soltar = retenerPantalla();
  return () => {
    soltar();
    clearInterval(reloj);
    programados.forEach(silenciar => silenciar());
  };
};
