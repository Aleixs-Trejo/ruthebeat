// Única puerta a Tone.js. Cadena: instrumento -> efectos -> mezcla (se graba) -> volumen -> analizador -> salida.
import * as Tone from 'tone';
import { EFECTOS, type EstadoEfectos, type IdEfecto } from '../lib/efectos';
import { INSTRUMENTO_INICIAL, type IdInstrumento } from '../lib/instrumentos';
import { FABRICAS_EFECTOS, type Efecto } from './efectos';
import { crearInstrumento, crearSintetizador, type Instrumento } from './instrumentos';

const crearCadena = () => {
  // Tone programa 100 ms por delante; al tocar en vivo se nota como retraso.
  Tone.getContext().lookAhead = 0;
  const volumen = new Tone.Gain();
  const analizador = new Tone.Waveform(256);
  volumen.chain(analizador, Tone.getDestination());
  const mezcla = new Tone.Gain();
  mezcla.connect(volumen);
  const entrada = new Tone.Gain();
  entrada.connect(mezcla);
  // Suena este mientras no se elija otro.
  const instrumento = crearSintetizador(INSTRUMENTO_INICIAL).connect(entrada) as Instrumento;
  return { instrumento, entrada, mezcla, volumen, analizador };
};

// Perezosa: en el servidor no hay audio.
let cadena: ReturnType<typeof crearCadena> | undefined;
let nivel = 1;
let ultimoPedido = 0;
// Cada efecto se crea la primera vez que se enciende y solo los encendidos entran en la cadena.
const efectos = new Map<IdEfecto, Efecto>();
let cableado = '';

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

export const aplicarEfectos = (estado: EstadoEfectos) => {
  const activos = EFECTOS.filter(({ id }) => estado[id]?.activo).map(({ id }) => {
    const efecto = efectos.get(id) ?? FABRICAS_EFECTOS[id]();
    efectos.set(id, efecto);
    efecto.aplicar(estado[id].valores);
    return { id, efecto };
  });

  const orden = activos.map(({ id }) => id).join();
  if (orden === cableado) return;
  cableado = orden;
  const { entrada, mezcla } = obtenerCadena();
  entrada.disconnect();
  efectos.forEach(({ salida }) => salida.disconnect());
  const final = activos.reduce<Tone.ToneAudioNode>((anterior, { efecto }) => {
    anterior.connect(efecto.entrada);
    return efecto.salida;
  }, entrada);
  final.connect(mezcla);
};

// El navegador solo deja arrancar el audio dentro de un gesto; en táctil, al levantar el dedo.
export const activarAudio = () => {
  if (Tone.getContext().state !== 'running') void Tone.start();
};

export const atacar = (nota: string, fuerza = 1) => {
  activarAudio();
  obtenerCadena().instrumento.triggerAttack(nota, undefined, fuerza);
};

export const soltar = (nota: string) => void cadena?.instrumento.triggerRelease(nota);

// Para lo que no es el instrumento del teclado y también pasa por los efectos.
export const entradaDeEfectos = () => obtenerCadena().entrada;

export const puntoDeGrabacion = () => obtenerCadena().mezcla;

export const leerOnda = () => cadena?.analizador.getValue();
