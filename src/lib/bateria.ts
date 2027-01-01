export type IdPieza =
  | 'bombo' | 'caja' | 'aro' | 'hihat' | 'hihat-abierto' | 'hihat-pedal' | 'tom1' | 'tom2' | 'tom-piso'
  | 'crash' | 'china' | 'ride' | 'campana' | 'cencerro' | 'pandereta';

export interface Pieza {
  id: IdPieza;
  nombre: string;
  // Código de tecla física inicial, igual en cualquier distribución.
  tecla: string;
  muestra: string;
  volumen: number;
}

export const PIEZAS: Pieza[] = [
  { id: 'crash', nombre: 'Crash', tecla: 'KeyR', muestra: 'crash', volumen: 0.45 },
  { id: 'china', nombre: 'China', tecla: 'KeyI', muestra: 'china', volumen: 0.45 },
  { id: 'tom1', nombre: 'Tom 1', tecla: 'KeyF', muestra: 'tom1', volumen: 1.2 },
  { id: 'tom2', nombre: 'Tom 2', tecla: 'KeyG', muestra: 'tom2', volumen: 1.2 },
  { id: 'ride', nombre: 'Ride', tecla: 'KeyJ', muestra: 'ride', volumen: 0.6 },
  { id: 'campana', nombre: 'Campana', tecla: 'KeyU', muestra: 'campana', volumen: 0.5 },
  { id: 'hihat-abierto', nombre: 'Hi-hat abierto', tecla: 'KeyE', muestra: 'hihat-abierto', volumen: 0.4 },
  { id: 'hihat', nombre: 'Hi-hat', tecla: 'KeyD', muestra: 'hihat', volumen: 0.7 },
  { id: 'caja', nombre: 'Caja', tecla: 'KeyS', muestra: 'caja', volumen: 1.3 },
  { id: 'tom-piso', nombre: 'Tom de piso', tecla: 'KeyH', muestra: 'tom-piso', volumen: 1.15 },
  { id: 'aro', nombre: 'Aro', tecla: 'KeyA', muestra: 'aro', volumen: 0.6 },
  { id: 'bombo', nombre: 'Bombo', tecla: 'Space', muestra: 'bombo', volumen: 0.65 },
  { id: 'hihat-pedal', nombre: 'Pedal', tecla: 'KeyC', muestra: 'hihat-pedal', volumen: 0.6 },
  { id: 'cencerro', nombre: 'Cencerro', tecla: 'KeyK', muestra: 'cencerro', volumen: 0.4 },
  { id: 'pandereta', nombre: 'Pandereta', tecla: 'KeyL', muestra: 'pandereta', volumen: 0.45 },
];

export type Teclas = Record<IdPieza, string>;

export const TECLAS_INICIALES = Object.fromEntries(PIEZAS.map(p => [p.id, p.tecla])) as Teclas;

const SIGNOS: Record<string, string> = {
  Space: 'Espacio', Comma: ',', Period: '.', Slash: '/', Semicolon: ';',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
};

// Fuera quedan Escape, Tab y Enter: cierran, mueven el foco y activan.
export const teclaValida = (codigo: unknown): codigo is string =>
  typeof codigo === 'string' && (/^(Key[A-Z]|Digit\d|Numpad\d)$/.test(codigo) || Object.hasOwn(SIGNOS, codigo));

export const etiquetaTecla = (codigo: string) => SIGNOS[codigo] ?? codigo.replace(/^(Key|Digit)/, '').replace('Numpad', 'N');

// Si otra pieza ya usaba la tecla, se queda con la que esta deja libre.
export const asignarTecla = (teclas: Teclas, id: IdPieza, codigo: string): Teclas => {
  if (!teclaValida(codigo)) return teclas;
  const otra = PIEZAS.find(p => teclas[p.id] === codigo);
  return { ...teclas, ...(otra && { [otra.id]: teclas[id] }), [id]: codigo };
};

export const leerTeclas = (guardado: string | null): Teclas => {
  let datos: Partial<Record<IdPieza, unknown>> = {};
  try {
    datos = JSON.parse(guardado ?? '{}') ?? {};
  } catch {}
  return PIEZAS.reduce((teclas, { id }) => {
    const codigo = datos[id];
    return teclaValida(codigo) ? asignarTecla(teclas, id, codigo) : teclas;
  }, TECLAS_INICIALES);
};

export const piezaPorTecla = (teclas: Teclas, codigo: string) => PIEZAS.find(p => teclas[p.id] === codigo);

export const cortaAbierto = (id: IdPieza) => id === 'hihat' || id === 'hihat-pedal';

export interface Kit {
  id: 'rock' | 'pop' | 'rock80' | 'electronico' | 'jazz' | 'lofi' | 'metal' | 'trap';
  nombre: string;
  // muestras: grabaciones; capa: además síntesis en bombo y toms; sintesis: todo generado.
  fuente: 'muestras' | 'capa' | 'sintesis';
  graves: number;
  agudos: number;
  reverb: { mezcla: number; segundos: number };
  // Afinación: 1 es la de la muestra.
  tono?: number;
  // Frecuencia desde la que se recortan los agudos.
  corte?: number;
  // Saturación, de 0 a 1.
  sucio?: number;
  // Bombo sintetizado largo y grave, tipo 808.
  bombo808?: true;
}

export const KITS: Kit[] = [
  { id: 'rock', nombre: 'Rock', fuente: 'muestras', graves: 5, agudos: 1, reverb: { mezcla: 0.25, segundos: 1 } },
  { id: 'pop', nombre: 'Pop', fuente: 'muestras', graves: -2, agudos: 6, reverb: { mezcla: 0.08, segundos: 0.5 } },
  { id: 'rock80', nombre: "Rock 80's", fuente: 'capa', graves: 4, agudos: 4, reverb: { mezcla: 0.7, segundos: 2.2 } },
  { id: 'electronico', nombre: 'Electrónico', fuente: 'sintesis', graves: 2, agudos: 0, reverb: { mezcla: 0.12, segundos: 0.8 } },
  { id: 'jazz', nombre: 'Jazz', fuente: 'muestras', graves: -3, agudos: -2, reverb: { mezcla: 0.2, segundos: 1.4 }, tono: 1.12, corte: 9000 },
  { id: 'lofi', nombre: 'Lo-fi', fuente: 'muestras', graves: 4, agudos: -6, reverb: { mezcla: 0.15, segundos: 0.9 }, tono: 0.85, corte: 3800, sucio: 0.35 },
  { id: 'metal', nombre: 'Metal', fuente: 'capa', graves: 6, agudos: 7, reverb: { mezcla: 0.18, segundos: 0.8 }, tono: 0.93, sucio: 0.2 },
  { id: 'trap', nombre: 'Trap', fuente: 'sintesis', graves: 5, agudos: 4, reverb: { mezcla: 0.05, segundos: 0.6 }, bombo808: true },
];

export const leerKit = (guardado: string | null) => KITS.find(k => k.id === guardado)?.id ?? KITS[0]!.id;

export type Vista = 'bateria' | 'pads';
export const leerVista = (guardado: string | null): Vista => (guardado === 'pads' ? 'pads' : 'bateria');
