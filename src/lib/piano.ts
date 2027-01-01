const NOMBRES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const MIDI_MIN = 21;
export const MIDI_MAX = 108;

export const VISIBLES_MIN = 7;
export const VISIBLES_MAX = 21;

export const nombreNota = (midi: number) => `${NOMBRES[midi % 12]}${Math.floor(midi / 12) - 1}`;

export const midiDe = (nota: string, octava: number) => (octava + 1) * 12 + NOMBRES.indexOf(nota);

export const esDelPiano = (midi: number) => midi >= MIDI_MIN && midi <= MIDI_MAX;

let blancasPrevias = 0;
export const TECLAS_PIANO = Array.from({ length: MIDI_MAX - MIDI_MIN + 1 }, (_, i) => {
  const midi = MIDI_MIN + i;
  const negra = NOMBRES[midi % 12]!.endsWith('#');
  const tecla = { midi, negra, nombre: nombreNota(midi), octava: Math.floor(midi / 12) - 1, blancasAntes: blancasPrevias };
  if (!negra) blancasPrevias++;
  return tecla;
});

export const BLANCAS = blancasPrevias;

// El piano empieza en A0, así que C1 es la tercera tecla blanca.
export const indiceDeDo = (octava: number) => Math.max(0, 2 + 7 * (octava - 1));

export const limitarVisibles = (visibles: number) => Math.min(VISIBLES_MAX, Math.max(VISIBLES_MIN, Math.round(visibles)));

export const limitarInicio = (inicio: number, visibles: number) => Math.min(BLANCAS - visibles, Math.max(0, inicio));
