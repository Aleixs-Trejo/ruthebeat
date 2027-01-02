import type { IdPieza } from './bateria';

export interface Nota {
  // Segundos desde el primer tiempo del proyecto.
  inicio: number;
  duracion: number;
  midi?: number;
  pieza?: IdPieza;
  fuerza?: number;
  // Variación de volumen sobre la fuerza, al humanizar.
  matiz?: number;
  // Velocidad de la muestra: los rebotes de un redoble no suenan clavados.
  tono?: number;
}

// Líneas por tiempo: negras, corcheas y semicorcheas.
export const AJUSTES = [
  { valor: 0, nombre: 'Sin ajuste' },
  { valor: 1, nombre: 'Negras' },
  { valor: 2, nombre: 'Corcheas' },
  { valor: 4, nombre: 'Semicorcheas' },
];

export const ajustar = (notas: Nota[], bpm: number | null, division: number) => {
  if (!bpm || !division) return notas;
  const linea = 60 / bpm / division;
  return notas.map(n => ({ ...n, inicio: Math.round(n.inicio / linea) * linea }));
};

export const crearRegistro = () => {
  const notas: Nota[] = [];
  const abiertas = new Map<number, Nota>();
  const soltar = (midi: number, en: number) => {
    const nota = abiertas.get(midi);
    if (!nota) return;
    nota.duracion = en - nota.inicio;
    abiertas.delete(midi);
  };
  return {
    atacar: (midi: number, en: number, fuerza = 1) => {
      soltar(midi, en);
      const nota: Nota = { midi, inicio: en, duracion: 0, ...(fuerza !== 1 && { fuerza }) };
      abiertas.set(midi, nota);
      notas.push(nota);
    },
    soltar,
    golpe: (pieza: IdPieza, fuerza: number, en: number) => void notas.push({ pieza, fuerza, inicio: en, duracion: 0 }),
    cerrar: (en: number) => {
      [...abiertas.keys()].forEach(midi => soltar(midi, en));
      return notas;
    },
  };
};

// Un golpe apenas adelantado al recorte es el primero del tramo, no uno de fuera.
const ADELANTO = 0.15;

export const notasEnTramo = (notas: Nota[], desde: number, hasta: number) =>
  notas
    .filter(n => n.inicio >= desde - ADELANTO && n.inicio < hasta)
    .map(n => {
      const inicio = Math.max(desde, n.inicio);
      return { ...n, inicio, duracion: Math.min(n.duracion, hasta - inicio) };
    });
