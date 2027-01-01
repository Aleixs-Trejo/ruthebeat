import { detectarFrecuencia } from '../lib/afinador';
import { pedirMicrofono } from './microfono';

// Escucha el micrófono y avisa la altura unas diez veces por segundo. Devuelve cómo apagarlo.
export const escuchar = async (alOir: (hz: number | null) => void) => {
  const flujo = await pedirMicrofono();
  const contexto = new AudioContext();
  const analizador = contexto.createAnalyser();
  analizador.fftSize = 4096;
  contexto.createMediaStreamSource(flujo).connect(analizador);
  const muestras = new Float32Array(analizador.fftSize);
  const reloj = setInterval(() => {
    analizador.getFloatTimeDomainData(muestras);
    alOir(detectarFrecuencia(muestras, contexto.sampleRate));
  }, 100);
  return () => {
    clearInterval(reloj);
    flujo.getTracks().forEach(pista => pista.stop());
    void contexto.close();
  };
};
