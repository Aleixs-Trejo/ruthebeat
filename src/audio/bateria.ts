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

const CON_CAPA: IdPieza[] = ['bombo', 'tom1', 'tom2', 'tom-piso'];

// Una batería completa sobre el contexto actual de Tone (el de la pantalla o uno para generar audio).
export const crearBateria = (salida: Tone.ToneAudioNode) => {
  const contexto = Tone.getContext();
  const entrada = contexto.createGain();
  const graves = contexto.createBiquadFilter();
  const agudos = contexto.createBiquadFilter();
  const sala = contexto.createConvolver();
  const envio = contexto.createGain();
  graves.type = 'lowshelf';
  graves.frequency.value = 180;
  agudos.type = 'highshelf';
  agudos.frequency.value = 4500;
  Tone.connect(entrada, graves);
  Tone.connect(graves, agudos);
  Tone.connect(agudos, salida);
  Tone.connect(envio, sala);
  Tone.connect(sala, salida);

  let kit: Kit;
  // El golpe en curso: cuándo suena y si es seco (no pasa por la sala).
  let cuando = 0;
  let seco = false;
  const conectar = (nodo: GainNode) => {
    Tone.connect(nodo, entrada);
    if (!seco) Tone.connect(nodo, envio);
  };

  const envolvente = (volumen: number, duracion: number) => {
    const ganancia = contexto.createGain();
    ganancia.gain.setValueAtTime(volumen, cuando);
    ganancia.gain.exponentialRampToValueAtTime(0.001, cuando + duracion);
    conectar(ganancia);
    return ganancia;
  };

  // Un tono que cae de frecuencia: bombo, toms y cencerro.
  const tono = (desde: number, hasta: number, duracion: number, volumen: number, tipo: OscillatorType = 'sine') => {
    const oscilador = contexto.createOscillator();
    oscilador.type = tipo;
    oscilador.frequency.setValueAtTime(desde, cuando);
    oscilador.frequency.exponentialRampToValueAtTime(hasta, cuando + duracion / 2);
    const ganancia = envolvente(volumen, duracion);
    Tone.connect(oscilador, ganancia);
    oscilador.start(cuando);
    oscilador.stop(cuando + duracion);
    return ganancia;
  };

  let bufferRuido: AudioBuffer | undefined;

  // Ruido filtrado: caja, platillos y pandereta.
  const ruido = (corte: number, duracion: number, volumen: number) => {
    if (!bufferRuido) {
      bufferRuido = contexto.createBuffer(1, contexto.sampleRate * 2, contexto.sampleRate);
      bufferRuido.getChannelData(0).forEach((_, i, datos) => (datos[i] = Math.random() * 2 - 1));
    }
    const fuente = contexto.createBufferSource();
    const filtro = contexto.createBiquadFilter();
    fuente.buffer = bufferRuido;
    filtro.type = 'highpass';
    filtro.frequency.value = corte;
    const ganancia = envolvente(volumen, duracion);
    Tone.connect(fuente, filtro);
    Tone.connect(filtro, ganancia);
    fuente.start(cuando);
    fuente.stop(cuando + duracion);
    return ganancia;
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
  
// Los hi-hat abiertos que aún suenan.
  let abiertos: GainNode[] = [];

  const cortar = () => {
    abiertos.forEach(({ gain }) => {
      gain.cancelScheduledValues(cuando);
      gain.setTargetAtTime(0, cuando, 0.02);
    });
    abiertos = [];
  };

  return {
    fijarKit: (nuevo: Kit) => {
      kit = nuevo;
      graves.gain.value = nuevo.graves;
      agudos.gain.value = nuevo.agudos;
      sala.buffer = impulso(nuevo.reverb.segundos);
      envio.gain.value = nuevo.reverb.mezcla;
    },
    tocar: ({ id, muestra, volumen, velocidad = 1 }: Pieza, fuerza: number, en = contexto.currentTime) => {
      cuando = en;
      if (cortaAbierto(id)) cortar();
      seco = id === 'bombo' && (kit.id === 'rock' || kit.id === 'pop');
      const nivel = volumen * fuerza;
      let ganancia: GainNode;
      const buffer = buffers.get(muestra);
      if (kit.fuente === 'sintesis' || !buffer) ganancia = SINTESIS[id](nivel * 0.8);
      else {
        const fuente = contexto.createBufferSource();
        fuente.buffer = buffer;
        fuente.playbackRate.value = velocidad;
        ganancia = contexto.createGain();
        // La grabación de la campana sola no suena a campana: se reparte con el tono metálico.
        ganancia.gain.value = id === 'campana' ? nivel * 0.6 : nivel;
        Tone.connect(fuente, ganancia);
        conectar(ganancia);
        fuente.start(cuando);
        if (id === 'campana') SINTESIS.campana(nivel * 0.6);
        // El golpe de la maza: un chasquido y un empujón grave muy cortos.
        if (id === 'bombo') {
          ruido(2500, 0.018, nivel * 0.5);
          tono(190, 60, 0.09, nivel * 0.8);
        }
        if (kit.fuente === 'capa' && CON_CAPA.includes(id)) SINTESIS[id](nivel * 0.45);
      }
      if (id === 'hihat-abierto') abiertos.push(ganancia);
    },
  };
};

let enVivo: ReturnType<typeof crearBateria> | undefined;
const obtenerBateria = () => (enVivo ??= crearBateria(entradaDeEfectos()));

export const fijarKit = (kit: Kit) => obtenerBateria().fijarKit(kit);

export const tocar = (pieza: Pieza, fuerza: number) => {
  activarAudio();
  obtenerBateria().tocar(pieza, fuerza);
};
