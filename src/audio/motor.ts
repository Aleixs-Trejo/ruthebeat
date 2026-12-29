// Única puerta a Tone.js. Cadena: instrumento -> efectos -> volumen -> analizador -> salida.
import * as Tone from 'tone';

const crearCadena = () => {
  // Tone programa 100 ms por delante; al tocar en vivo se nota como retraso.
  Tone.getContext().lookAhead = 0;
  const volumen = new Tone.Gain();
  const analizador = new Tone.Waveform(256);
  volumen.chain(analizador, Tone.getDestination());
  const efectos: Tone.ToneAudioNode[] = [];
  const synth = new Tone.PolySynth(Tone.Synth);
  synth.maxPolyphony = 64;
  synth.chain(...efectos, volumen);
  return { synth, volumen, analizador };
};

// Perezosa: en el servidor no hay audio.
let cadena: ReturnType<typeof crearCadena> | undefined;
let nivel = 1;

const obtenerCadena = () => {
  if (!cadena) {
    cadena = crearCadena();
    cadena.volumen.gain.value = nivel;
  }
  return cadena;
};

export const fijarVolumen = (porcentaje: number) => {
  // Cuadrático: el oído percibe el volumen de forma no lineal.
  nivel = (porcentaje / 100) ** 2;
  cadena?.volumen.gain.rampTo(nivel, 0.02);
};

// El navegador solo deja arrancar el audio dentro de un gesto; en táctil, al levantar el dedo.
export const activarAudio = () => {
  if (Tone.getContext().state !== 'running') void Tone.start();
};

export const atacar = (nota: string) => {
  activarAudio();
  obtenerCadena().synth.triggerAttack(nota);
};

export const soltar = (nota: string) => cadena?.synth.triggerRelease(nota);

export const leerOnda = () => cadena?.analizador.getValue();
