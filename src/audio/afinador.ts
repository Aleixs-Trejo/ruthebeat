import { detectarFrecuencia } from '../lib/afinador';

// Escucha el micrófono y avisa la altura unas diez veces por segundo. Devuelve cómo apagarlo.
export const escuchar = async (alOir: (hz: number | null) => void) => {
  // Los filtros de llamadas deforman un instrumento.
  const flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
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
