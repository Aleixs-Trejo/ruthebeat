// Única puerta a Tone.js. Cadena: instrumento -> efectos -> volumen -> analizador -> salida.
import * as Tone from 'tone';

const crearCadena = () => {
  const volumen = new Tone.Gain();
  const analizador = new Tone.Waveform(256);
  volumen.chain(analizador, Tone.getDestination());
  const efectos: Tone.ToneAudioNode[] = [];
  const synth = new Tone.PolySynth(Tone.Synth);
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

export const tocar = async (nota: string) => {
  // El navegador mantiene el audio suspendido hasta un gesto del usuario.
  await Tone.start();
  obtenerCadena().synth.triggerAttackRelease(nota, '8n');
};

export const leerOnda = () => cadena?.analizador.getValue();
