import * as Tone from 'tone';
import type { IdInstrumento } from '../lib/instrumentos';
import { MUESTRAS } from '../lib/muestras';

export type Instrumento = Tone.PolySynth<any> | Tone.Sampler;
type IdSintetizador = Exclude<IdInstrumento, keyof typeof MUESTRAS>;

// Los volúmenes (dB) igualan la sonoridad entre timbres.
const FABRICAS: Record<IdSintetizador, () => Tone.PolySynth<any>> = {
  'piano-electrico': () =>
    new Tone.PolySynth(Tone.FMSynth, {
      volume: -6,
      harmonicity: 3,
      modulationIndex: 8,
      envelope: { attack: 0.005, decay: 1.4, sustain: 0.15, release: 0.8 },
      modulationEnvelope: { attack: 0.002, decay: 0.4, sustain: 0.05, release: 0.5 },
    }),
  bajo: () =>
    new Tone.PolySynth(Tone.MonoSynth, {
      volume: -3,
      oscillator: { type: 'fatsawtooth', count: 2, spread: 8 },
      envelope: { attack: 0.005, decay: 0.3, sustain: 0.6, release: 0.15 },
      // El filtro se cierra tras el ataque: da el golpe de la cuerda.
      filter: { type: 'lowpass', Q: 1 },
      filterEnvelope: { attack: 0.002, decay: 0.18, sustain: 0.25, release: 0.2, baseFrequency: 90, octaves: 3.2 },
    }),
  organo: () =>
    new Tone.PolySynth(Tone.Synth, {
      volume: -10,
      oscillator: { type: 'custom', partials: [1, 0.6, 0.4, 0, 0.25, 0, 0, 0.15] },
      envelope: { attack: 0.02, decay: 0.01, sustain: 1, release: 0.12 },
    }),
  trompeta: () =>
    new Tone.PolySynth(Tone.MonoSynth, {
      volume: -14,
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.04, decay: 0.15, sustain: 0.8, release: 0.12 },
      // El filtro se abre un instante después: el brillo del metal.
      filter: { type: 'lowpass', Q: 2 },
      filterEnvelope: { attack: 0.07, decay: 0.2, sustain: 0.6, release: 0.2, baseFrequency: 400, octaves: 3 },
    }),
  saxo: () =>
    new Tone.PolySynth(Tone.MonoSynth, {
      volume: -14,
      // Armónicos impares fuertes: el tono nasal de la lengüeta.
      oscillator: { type: 'custom', partials: [1, 0.5, 0.7, 0.3, 0.45, 0.2, 0.25, 0.1, 0.12] },
      envelope: { attack: 0.06, decay: 0.2, sustain: 0.85, release: 0.18 },
      filter: { type: 'lowpass', Q: 3 },
      filterEnvelope: { attack: 0.09, decay: 0.3, sustain: 0.7, release: 0.2, baseFrequency: 350, octaves: 2.6 },
    }),
  lead: () =>
    new Tone.PolySynth(Tone.Synth, {
      volume: -14,
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.01, decay: 0.15, sustain: 0.6, release: 0.25 },
    }),
  pad: () =>
    new Tone.PolySynth(Tone.Synth, {
      volume: -14,
      oscillator: { type: 'fatsawtooth', count: 3, spread: 25 },
      envelope: { attack: 0.6, decay: 0.5, sustain: 0.8, release: 1.8 },
    }),
  'ocho-bits': () =>
    new Tone.PolySynth(Tone.Synth, {
      volume: -16,
      oscillator: { type: 'square' },
      envelope: { attack: 0.001, decay: 0.05, sustain: 0.8, release: 0.05 },
    }),
};

export const crearSintetizador = (id: IdSintetizador) => {
  const sintetizador = FABRICAS[id]();
  sintetizador.maxPolyphony = 64;
  return sintetizador;
};

const cargarMuestras = ({ carpeta, notas, volumen }: (typeof MUESTRAS)[keyof typeof MUESTRAS]) =>
  new Promise<Tone.Sampler>((resolver, rechazar) => {
    const sampler: Tone.Sampler = new Tone.Sampler({
      urls: notas,
      baseUrl: `${import.meta.env.BASE_URL}muestras/${carpeta}/`,
      release: 0.8,
      volume: volumen,
      onload: () => resolver(sampler),
      onerror: error => {
        sampler.dispose();
        rechazar(error);
      },
    });
  });

export const crearInstrumento = async (id: IdInstrumento): Promise<Instrumento> =>
  id === 'piano' || id === 'guitarra' || id === 'cuerdas' ? cargarMuestras(MUESTRAS[id]) : crearSintetizador(id);
