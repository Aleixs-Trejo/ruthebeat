import * as Tone from 'tone';
import { cortaAbierto, PIEZAS, type IdPieza, type Kit, type Pieza } from '../lib/bateria';
import { activarAudio, entradaDeEfectos } from './motor';

const buffers = new Map<string, AudioBuffer>();

export const cargarMuestras = () =>
  Promise.all(
    [...new Set(PIEZAS.map(p => p.muestra))].map(async muestra => {
      const respuesta = await fetch(`${import.meta.env.BASE_URL}muestras/bateria/${muestra}.mp3`);
      if (!respuesta.ok) throw new Error(muestra);
      buffers.set(muestra, await Tone.getContext().decodeAudioData(await respuesta.arrayBuffer()));
    }),
  );

const crearBus = () => {
  const contexto = Tone.getContext();
  const entrada = contexto.createGain();
  const graves = contexto.createBiquadFilter();
  const agudos = contexto.createBiquadFilter();
  const sala = contexto.createConvolver();
  const envio = contexto.createGain();
  const salida = entradaDeEfectos();
  graves.type = 'lowshelf';
  graves.frequency.value = 180;
  agudos.type = 'highshelf';
  agudos.frequency.value = 4500;
  Tone.connect(entrada, graves);
  Tone.connect(graves, agudos);
  Tone.connect(agudos, salida);
  Tone.connect(envio, sala);
  Tone.connect(sala, salida);
  return { entrada, graves, agudos, sala, envio };
};

let bus: ReturnType<typeof crearBus> | undefined;
const obtenerBus = () => (bus ??= crearBus());

// Ruido que se apaga: sirve como respuesta de una sala.
const impulso = (segundos: number) => {
  const contexto = Tone.getContext();
  const largo = Math.ceil(contexto.sampleRate * segundos);
  const buffer = contexto.createBuffer(2, largo, contexto.sampleRate);
  for (let c = 0; c < 2; c++) {
    const canal = buffer.getChannelData(c);
    for (let i = 0; i < largo; i++) canal[i] = (Math.random() * 2 - 1) * (1 - i / largo) ** 3;
  }
  return buffer;
};

let kit: Kit;

export const fijarKit = (nuevo: Kit) => {
  kit = nuevo;
  const { graves, agudos, sala, envio } = obtenerBus();
  graves.gain.value = nuevo.graves;
  agudos.gain.value = nuevo.agudos;
  sala.buffer = impulso(nuevo.reverb.segundos);
  envio.gain.value = nuevo.reverb.mezcla;
};

// El golpe en curso: si es seco no pasa por la sala.
let seco = false;
const conectar = (nodo: GainNode) => {
  const { entrada, envio } = obtenerBus();
  Tone.connect(nodo, entrada);
  if (!seco) Tone.connect(nodo, envio);
};

const envolvente = (volumen: number, duracion: number) => {
  const contexto = Tone.getContext();
  const ganancia = contexto.createGain();
  const ahora = contexto.currentTime;
  ganancia.gain.setValueAtTime(volumen, ahora);
  ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + duracion);
  conectar(ganancia);
  return ganancia;
};

// Un tono que cae de frecuencia: bombo, toms y cencerro.
const tono = (desde: number, hasta: number, duracion: number, volumen: number, tipo: OscillatorType = 'sine') => {
  const contexto = Tone.getContext();
  const oscilador = contexto.createOscillator();
  const ahora = contexto.currentTime;
  oscilador.type = tipo;
  oscilador.frequency.setValueAtTime(desde, ahora);
  oscilador.frequency.exponentialRampToValueAtTime(hasta, ahora + duracion / 2);
  const salida = envolvente(volumen, duracion);
  Tone.connect(oscilador, salida);
  oscilador.start(ahora);
  oscilador.stop(ahora + duracion);
  return salida;
};

let bufferRuido: AudioBuffer | undefined;

// Ruido filtrado: caja, platillos y pandereta.
const ruido = (corte: number, duracion: number, volumen: number) => {
  const contexto = Tone.getContext();
  if (!bufferRuido) {
    bufferRuido = contexto.createBuffer(1, contexto.sampleRate * 2, contexto.sampleRate);
    bufferRuido.getChannelData(0).forEach((_, i, datos) => (datos[i] = Math.random() * 2 - 1));
  }
  const fuente = contexto.createBufferSource();
  const filtro = contexto.createBiquadFilter();
  fuente.buffer = bufferRuido;
  filtro.type = 'highpass';
  filtro.frequency.value = corte;
  const salida = envolvente(volumen, duracion);
  Tone.connect(fuente, filtro);
  Tone.connect(filtro, salida);
  fuente.start();
  fuente.stop(contexto.currentTime + duracion);
  return salida;
};

const SINTESIS: Record<IdPieza, (v: number) => GainNode> = {
  bombo: v => tono(150, 45, 0.45, v),
  caja: v => (tono(220, 160, 0.12, v * 0.6), ruido(1500, 0.22, v * 0.7)),
  aro: v => tono(1700, 1500, 0.04, v),
  hihat: v => ruido(8000, 0.06, v),
  'hihat-pedal': v => ruido(7000, 0.04, v),
  'hihat-abierto': v => ruido(7500, 0.6, v),
  tom1: v => tono(260, 160, 0.35, v),
  tom2: v => tono(200, 120, 0.4, v),
  'tom-piso': v => tono(140, 80, 0.55, v),
  crash: v => ruido(4000, 1.6, v),
  ride: v => (tono(520, 515, 0.9, v * 0.25, 'square'), ruido(7000, 0.9, v * 0.5)),
  // Parciales sin relación armónica: es lo que suena a metal.
  campana: v => (tono(1180, 1178, 1.4, v * 0.35), tono(1760, 1757, 1.1, v * 0.25), tono(2650, 2646, 0.8, v * 0.15), tono(3940, 3935, 0.45, v * 0.1)),
  cencerro: v => (tono(800, 795, 0.3, v * 0.4, 'square'), tono(540, 535, 0.3, v * 0.4, 'square')),
  pandereta: v => ruido(9000, 0.25, v),
};

const CON_CAPA: IdPieza[] = ['bombo', 'tom1', 'tom2', 'tom-piso'];

// Los hi-hat abiertos que aún suenan.
let abiertos: GainNode[] = [];

const cortar = () => {
  const ahora = Tone.getContext().currentTime;
  abiertos.forEach(({ gain }) => {
    gain.cancelScheduledValues(ahora);
    gain.setTargetAtTime(0, ahora, 0.02);
  });
  abiertos = [];
};

export const tocar = ({ id, muestra, volumen, velocidad = 1 }: Pieza, fuerza: number) => {
  activarAudio();
  if (cortaAbierto(id)) cortar();
  seco = id === 'bombo' && (kit.id === 'rock' || kit.id === 'pop');
  const nivel = volumen * fuerza;
  let salida: GainNode;
  const buffer = buffers.get(muestra);
  if (kit.fuente === 'sintesis' || !buffer) salida = SINTESIS[id](nivel * 0.8);
  else {
    const contexto = Tone.getContext();
    const fuente = contexto.createBufferSource();
    fuente.buffer = buffer;
    fuente.playbackRate.value = velocidad;
    salida = contexto.createGain();
    // La grabación de la campana sola no suena a campana: se reparte con el tono metálico.
    salida.gain.value = id === 'campana' ? nivel * 0.6 : nivel;
    Tone.connect(fuente, salida);
    conectar(salida);
    fuente.start();
    if (id === 'campana') SINTESIS.campana(nivel * 0.6);
    // El golpe de la maza: un chasquido y un empujón grave muy cortos.
    if (id === 'bombo') {
      ruido(2500, 0.018, nivel * 0.5);
      tono(190, 60, 0.09, nivel * 0.8);
    }
    if (kit.fuente === 'capa' && CON_CAPA.includes(id)) SINTESIS[id](nivel * 0.45);
  }
  if (id === 'hihat-abierto') abiertos.push(salida);
};
