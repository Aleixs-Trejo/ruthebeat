import { CASILLAS_POR_COMPAS } from './secuencia';

// Segundos que mide cada unidad de la regla: un compás de 4/4, o un segundo sin BPM.
export const unidadDe = (bpm: number | null) => (bpm ? 240 / bpm : 1);

export const inicioDeUnidad = (segundos: number, bpm: number | null) => Math.floor(segundos / unidadDe(bpm) + 1e-6) * unidadDe(bpm);

// Picos de `total` tramos de `paso` segundos desde el inicio de la canción.
export const tira = (canales: Float32Array[], frecuencia: number, desfaseMs: number, paso: number, total: number) => {
  const desfase = (desfaseMs / 1000) * frecuencia;
  return Array.from({ length: total }, (_, i) => {
    const desde = Math.max(0, Math.round(i * paso * frecuencia - desfase));
    const hasta = Math.round((i + 1) * paso * frecuencia - desfase);
    let maximo = 0;
    for (const canal of canales) {
      for (let n = desde; n < Math.min(hasta, canal.length); n++) maximo = Math.max(maximo, Math.abs(canal[n]!));
    }
    return Math.min(1, maximo);
  });
};

// De 0 a 1 dentro de una pista escrita.
export const marcaDeEditor = (segundos: number, bpm: number, compases: number) => {
  const casillas = compases * CASILLAS_POR_COMPAS;
  const casilla = Math.floor((segundos / (240 / bpm)) * CASILLAS_POR_COMPAS + 1e-6);
  return Math.min(casillas - 1, Math.max(0, casilla)) / casillas;
};
