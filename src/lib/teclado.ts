export const OCTAVA_INICIAL = 4;
export const OCTAVA_MIN = 0;
export const OCTAVA_MAX = 8;

// En orden cromático; `posicion` es cuántas teclas blancas preceden a una negra.
export const TECLAS = [
  { tecla: 'a', nota: 'C' },
  { tecla: 'w', nota: 'C#', posicion: 1 },
  { tecla: 's', nota: 'D' },
  { tecla: 'e', nota: 'D#', posicion: 2 },
  { tecla: 'd', nota: 'E' },
  { tecla: 'f', nota: 'F' },
  { tecla: 't', nota: 'F#', posicion: 4 },
  { tecla: 'g', nota: 'G' },
  { tecla: 'y', nota: 'G#', posicion: 5 },
  { tecla: 'h', nota: 'A' },
  { tecla: 'u', nota: 'A#', posicion: 6 },
  { tecla: 'j', nota: 'B' },
] as const;

export const interpretarTecla = (key: string) => {
  if (/^[0-8]$/.test(key)) return { octava: Number(key) };
  const encontrada = TECLAS.find(({ tecla }) => tecla === key.toLowerCase());
  return encontrada ? { nota: encontrada.nota } : null;
};

export const limitarOctava = (octava: number) => Math.min(OCTAVA_MAX, Math.max(OCTAVA_MIN, octava));
