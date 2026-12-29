// Única puerta a Tone.js. Cadena: instrumento -> efectos -> volumen -> analizador -> salida.
import * as Tone from 'tone';
import { INSTRUMENTO_INICIAL, type IdInstrumento } from '../lib/instrumentos';
import { crearInstrumento, crearSintetizador, type Instrumento } from './instrumentos';

const crearCadena = () => {
  // Tone programa 100 ms por delante; al tocar en vivo se nota como retraso.
  Tone.getContext().lookAhead = 0;
  const volumen = new Tone.Gain();
  const analizador = new Tone.Waveform(256);
  volumen.chain(analizador, Tone.getDestination());
  const efectos: Tone.ToneAudioNode[] = [];
  const entrada = new Tone.Gain();
  entrada.chain(...efectos, volumen);
  // Suena este mientras no se elija otro.
  const instrumento: Instrumento = crearSintetizador(INSTRUMENTO_INICIAL).connect(entrada);
  return { instrumento, entrada, volumen, analizador };
};

// Perezosa: en el servidor no hay audio.
let cadena: ReturnType<typeof crearCadena> | undefined;
let nivel = 1;
let ultimoPedido = 0;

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

// Devuelve false si mientras cargaba se pidió otro.
export const fijarInstrumento = async (id: IdInstrumento) => {
  const pedido = ++ultimoPedido;
  const actual = obtenerCadena();
  const nuevo = await crearInstrumento(id);
  if (pedido !== ultimoPedido) {
    nuevo.dispose();
    return false;
  }
  const anterior = actual.instrumento;
  actual.instrumento = nuevo.connect(actual.entrada);
  anterior.releaseAll();
  // Se libera cuando ya terminó de apagarse la cola de las notas.
  setTimeout(() => anterior.dispose(), 3000);
  return true;
};

// El navegador solo deja arrancar el audio dentro de un gesto; en táctil, al levantar el dedo.
export const activarAudio = () => {
  if (Tone.getContext().state !== 'running') void Tone.start();
};

export const atacar = (nota: string) => {
  activarAudio();
  obtenerCadena().instrumento.triggerAttack(nota);
};

export const soltar = (nota: string) => void cadena?.instrumento.triggerRelease(nota);

export const leerOnda = () => cadena?.analizador.getValue();
