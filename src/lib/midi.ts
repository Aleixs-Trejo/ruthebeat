import type { IdPieza } from './bateria';
import { COMPASES } from './compas';
import { ajustar, type Nota } from './notas';
import type { Pista, Proyecto } from './proyecto';

// Tics por negra y velocidad de un golpe normal.
const TICS = 480;
const VELOCIDAD = 90;

// Números de General MIDI.
const PERCUSION: Record<IdPieza, number> = {
  crash: 49, china: 52, tom1: 50, tom2: 47, ride: 51, campana: 53, 'hihat-abierto': 46, hihat: 42,
  caja: 38, 'tom-piso': 43, aro: 37, bombo: 36, 'hihat-pedal': 44, cencerro: 56, pandereta: 54,
};

// Cantidad de longitud variable: 7 bits por byte, el más alto marca que sigue otro.
const variable = (n: number) => {
  const bytes = [n & 127];
  for (let resto = n >> 7; resto; resto >>= 7) bytes.unshift((resto & 127) | 128);
  return bytes;
};

const cuatro = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];

const trozo = (nombre: string, datos: number[]) => [...new TextEncoder().encode(nombre), ...cuatro(datos.length), ...datos];

type Evento = [tic: number, orden: number, bytes: number[]];

const pistaMidi = (nombre: string, eventos: Evento[]) => {
  const letras = [...new TextEncoder().encode(nombre)];
  const datos = [0, 255, 3, ...variable(letras.length), ...letras];
  let antes = 0;
  // En el mismo tic, primero se sueltan las notas y después entran las nuevas.
  for (const [tic, , bytes] of eventos.sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    // Byte a byte: una pista larga no cabe en los argumentos de un push.
    for (const byte of [...variable(tic - antes), ...bytes]) datos.push(byte);
    antes = tic;
  }
  datos.push(0, 255, 47, 0);
  return datos;
};

const eventosDe = (pista: Pista, notas: Nota[], canal: number, bpm: number) => {
  const tics = (segundos: number) => Math.max(0, Math.round((segundos * bpm * TICS) / 60));
  return notas.flatMap((n): Evento[] => {
    const midi = n.pieza ? PERCUSION[n.pieza] : n.midi!;
    const inicio = tics(n.inicio + pista.desfase / 1000);
    // Un golpe no tiene duración propia: dura una fusa.
    const fin = inicio + Math.max(1, n.pieza ? TICS / 8 : tics(n.duracion));
    const velocidad = Math.min(127, Math.max(1, Math.round(VELOCIDAD * (n.fuerza ?? 1) * (n.matiz ?? 1))));
    return [
      [inicio, 1, [0x90 + canal, midi, velocidad]],
      [fin, 0, [0x80 + canal, midi, 0]],
    ];
  });
};

// Un .mid con todas las pistas de notas, aunque estén silenciadas; null si no hay ninguna.
export const aMidi = (proyecto: Proyecto) => {
  const conNotas = proyecto.pistas.filter(p => p.notas?.length);
  if (!conNotas.length) return null;
  const bpm = proyecto.bpm ?? 120;
  const general = proyecto.compas?.general ?? '4/4';
  const [arriba, abajo] = general.split('/').map(Number) as [number, number];
  const cambios = Object.entries(proyecto.compas?.cambios ?? {});
  // Los cambios de compás se ubican sumando lo que duran los anteriores.
  const largoDe = (id: string) => (COMPASES.find(c => c.id === id)!.tiempos.reduce((suma: number, t) => suma + t, 0) * TICS) / 12;
  const marca = (id: string): number[] => {
    const [n, d] = id.split('/').map(Number) as [number, number];
    return [255, 88, 4, n, Math.log2(d), 24, 8];
  };
  const micros = Math.round(60_000_000 / bpm);
  const compases: Evento[] = [];
  let tic = 0;
  let vigente: string = `${arriba}/${abajo}`;
  const ultimo = cambios.reduce((max, [i]) => Math.max(max, Number(i) + 1), 0);
  for (let i = 0; i <= ultimo; i++) {
    const id = proyecto.compas?.cambios?.[i] ?? general;
    if (!i || id !== vigente) compases.push([tic, 1, marca(id)]);
    vigente = id;
    tic += largoDe(id);
  }
  const pistas = [
    pistaMidi(proyecto.nombre, [[0, 0, [255, 81, 3, ...cuatro(micros).slice(1)]], ...compases]),
    ...conNotas.map((p, i) => {
      // El canal 10 (9) es el de percusión; las demás lo saltan.
      const canal = p.origen === 'bateria' ? 9 : i >= 9 ? i + 1 : i;
      return pistaMidi(p.nombre, eventosDe(p, ajustar(p.notas!, p.bpmAjuste ?? bpm, p.ajuste ?? 0), canal, bpm));
    }),
  ];
  return new Uint8Array([...trozo('MThd', [0, 1, 0, pistas.length, TICS >> 8, TICS & 255]), ...pistas.flatMap(p => trozo('MTrk', p))]);
};
