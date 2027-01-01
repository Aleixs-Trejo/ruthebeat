export const INSTRUMENTOS = [
  { id: 'piano', nombre: 'Piano de cola' },
  { id: 'guitarra', nombre: 'Guitarra' },
  { id: 'cuerdas', nombre: 'Cuerdas' },
  { id: 'bajo', nombre: 'Bajo' },
  { id: 'piano-electrico', nombre: 'Piano eléctrico' },
  { id: 'organo', nombre: 'Órgano' },
  { id: 'trompeta', nombre: 'Trompeta' },
  { id: 'saxo', nombre: 'Saxo' },
  { id: 'lead', nombre: 'Lead' },
  { id: 'pad', nombre: 'Pad' },
  { id: 'ocho-bits', nombre: '8 bits' },
] as const;

export type IdInstrumento = (typeof INSTRUMENTOS)[number]['id'];

export const INSTRUMENTO_INICIAL = 'piano-electrico' satisfies IdInstrumento;
export const CLAVE_INSTRUMENTO = 'ruthebeat:instrumento';

export const leerInstrumento = (guardado: string | null): IdInstrumento =>
  INSTRUMENTOS.find(({ id }) => id === guardado)?.id ?? INSTRUMENTO_INICIAL;

// La octava en la que se empieza a escribir.
export const octavaDe = (id: IdInstrumento | undefined) => (id === 'bajo' ? 2 : 4);
