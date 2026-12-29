import * as Tone from 'tone';
import { EFECTOS, escalar, type IdEfecto } from '../lib/efectos';

export interface Efecto {
  entrada: Tone.ToneAudioNode;
  salida: Tone.ToneAudioNode;
  aplicar: (valores: number[]) => void;
  listo?: () => Promise<void>;
}

const reales = (id: IdEfecto, valores: number[]) =>
  EFECTOS.find(e => e.id === id)!.controles.map((c, i) => escalar(valores[i]!, c.min, c.max));

// Suma el efecto a la señal limpia sin bajarla; con la mezcla de Tone apenas se percibía.
const envio = (nodo: Tone.ToneAudioNode) => {
  const entrada = new Tone.Gain();
  const salida = new Tone.Gain();
  const nivel = new Tone.Gain(0);
  entrada.connect(salida);
  entrada.connect(nodo);
  nodo.connect(nivel);
  nivel.connect(salida);
  return { entrada, salida, nivel };
};

const distorsion = (): Efecto => {
  const entrada = new Tone.Gain();
  const saturacion = new Tone.Distortion({ oversample: '2x' });
  const tono = new Tone.Filter({ type: 'lowpass' });
  // La saturación sube el volumen percibido; se compensa solo en la señal tratada.
  const recorte = new Tone.Gain(0.7);
  const salida = new Tone.CrossFade();
  entrada.connect(salida.a);
  entrada.chain(saturacion, tono, recorte);
  recorte.connect(salida.b);
  return {
    entrada,
    salida,
    aplicar: valores => {
      const [intensidad, frecuencia, mezcla] = reales('distorsion', valores) as [number, number, number];
      saturacion.distortion = intensidad / 100;
      tono.frequency.value = frecuencia;
      salida.fade.value = mezcla / 100;
    },
  };
};

const chorus = (): Efecto => {
  const nodo = new Tone.Chorus({ delayTime: 3.5 }).start();
  return {
    entrada: nodo,
    salida: nodo,
    aplicar: valores => {
      const [velocidad, profundidad, mezcla] = reales('chorus', valores) as [number, number, number];
      nodo.frequency.value = velocidad;
      nodo.depth = profundidad / 100;
      nodo.wet.value = mezcla / 100;
    },
  };
};

const eco = (): Efecto => {
  const nodo = new Tone.FeedbackDelay({ maxDelay: 1, wet: 1 });
  const { entrada, salida, nivel } = envio(nodo);
  return {
    entrada,
    salida,
    aplicar: valores => {
      const [tiempo, repeticion, mezcla] = reales('eco', valores) as [number, number, number];
      nodo.delayTime.rampTo(tiempo / 1000, 0.05);
      nodo.feedback.value = repeticion / 100;
      nivel.gain.value = mezcla / 100;
    },
  };
};

// Reverb por convolución: los de Tone basados en AudioWorklet no funcionan sin HTTPS.
const reverb = (): Efecto => {
  const nodo = new Tone.Reverb({ wet: 1 });
  const { entrada, salida, nivel } = envio(nodo);
  let espera: ReturnType<typeof setTimeout>;
  let cola = '';
  return {
    entrada,
    salida,
    listo: () => nodo.ready,
    aplicar: valores => {
      const [duracion, antesala, mezcla] = reales('reverb', valores) as [number, number, number];
      // La convolución normalizada queda muy baja; se refuerza para que se note.
      nivel.gain.value = (mezcla / 100) * 3;
      if (cola === `${duracion}/${antesala}`) return;
      cola = `${duracion}/${antesala}`;
      // Regenerar la cola es costoso; se espera a que la perilla se detenga.
      clearTimeout(espera);
      espera = setTimeout(() => {
        nodo.preDelay = antesala / 1000;
        nodo.decay = duracion;
      }, 200);
    },
  };
};

export const FABRICAS_EFECTOS: Record<IdEfecto, () => Efecto> = { distorsion, chorus, eco, reverb };
