import { PIEZAS, type IdPieza } from './bateria';
import { barrasDe, limpiarMapa, type Mapa } from './compas';
import type { Nota } from './notas';
import { esDelPiano } from './piano';

// El tiempo se mide en 12 partes: caben semicorcheas (3), tresillos (4) y seisillos (2).
export const PARTES_POR_TIEMPO = 12;
export type Division = 3 | 4 | 6;
export const FUERZAS = [
  { valor: 0.5, nombre: 'Suave' },
  { valor: 1, nombre: 'Normal' },
  { valor: 1.4, nombre: 'Acento' },
];
// En 12/8 y muy lento pueden pasar de los 8 minutos: se comprueba al generar.
export const COMPASES_MAXIMOS = 64;

export interface Casilla {
  // Inicio y largo, en partes.
  paso: number;
  largo: number;
  pieza?: IdPieza;
  midi?: number;
  fuerza?: number;
  // Solo golpes de batería.
  flame?: boolean;
}

export interface Secuencia {
  compases: number;
  casillas: Casilla[];
  partes: 12;
  // Los tiempos que no van en semicorcheas.
  divisiones?: Record<number, 3 | 6>;
  // Copia del compás del proyecto; sin ella, 4/4.
  compas?: Mapa;
  // Variar apenas tiempo y fuerza al sonar; las casillas no cambian.
  humanizar?: true;
}

type Lugar = Omit<Casilla, 'largo'>;

export const secuenciaVacia = (): Secuencia => ({ compases: 1, casillas: [], partes: 12 });

// Antes se guardaba en semicorcheas.
export const actualizar = (s: Secuencia): Secuencia =>
  s.partes === 12 ? s : { ...s, partes: 12, casillas: s.casillas.map(c => c && { ...c, paso: c.paso * 3, largo: c.largo * 3 }) };

export const barras = (s: Secuencia) => barrasDe(s.compas, s.compases);

export const tiemposDe = (s: Secuencia) => barras(s).flatMap(b => b.tiempos);

export const divisionDe = (s: Secuencia, tiempo: number): Division => s.divisiones?.[tiempo] ?? 4;

// Los tiempos con puntillo van siempre en semicorcheas.
const anchoDeCelda = (s: Secuencia, tiempo: number, largo: number) => (largo === PARTES_POR_TIEMPO ? PARTES_POR_TIEMPO / divisionDe(s, tiempo) : 3);

const ubicar = (s: Secuencia, paso: number) => {
  const tiempos = tiemposDe(s);
  const i = Math.max(0, tiempos.findLastIndex(t => t.inicio <= paso));
  return { i, ...tiempos[i]!, ancho: anchoDeCelda(s, i, tiempos[i]!.largo) };
};

export const celdasDe = (s: Secuencia) =>
  tiemposDe(s).flatMap((t, tiempo) => {
    const largo = anchoDeCelda(s, tiempo, t.largo);
    return Array.from({ length: t.largo / largo }, (_, i) => ({ paso: t.inicio + i * largo, largo, tiempo }));
  });

const duracionDeParte = (bpm: number) => 60 / bpm / PARTES_POR_TIEMPO;

export const partesDe = (s: Secuencia) => {
  const ultima = barras(s).at(-1)!;
  return ultima.inicio + ultima.largo;
};

export const duracionDe = (s: Secuencia, bpm: number) => partesDe(s) * duracionDeParte(bpm);

const mismaFila = (a: Lugar, b: Lugar) => a.pieza === b.pieza && a.midi === b.midi;

export const casillaEn = (s: Secuencia, c: Lugar) => s.casillas.find(x => mismaFila(x, c) && x.paso <= c.paso && c.paso < x.paso + x.largo);

export const alternar = <T extends Secuencia>(s: T, c: Lugar): T => {
  const ocupada = casillaEn(s, c);
  if (ocupada) return { ...s, casillas: s.casillas.filter(x => x !== ocupada) };
  if (c.paso < 0 || c.paso >= partesDe(s)) return s;
  return { ...s, casillas: [...s.casillas, { ...c, largo: ubicar(s, c.paso).ancho }] };
};

// hasta: el inicio de la última casilla que debe cubrir.
export const alargar = <T extends Secuencia>(s: T, c: Lugar, hasta: number): T => {
  const tope = Math.min(partesDe(s), ...s.casillas.filter(x => mismaFila(x, c) && x.paso > c.paso).map(x => x.paso));
  const largo = Math.max(ubicar(s, c.paso).ancho, Math.min(tope, hasta + ubicar(s, hasta).ancho) - c.paso);
  return { ...s, casillas: s.casillas.map(x => (mismaFila(x, c) && x.paso === c.paso ? { ...x, largo } : x)) };
};

const conDivisiones = (s: Secuencia, divisiones: Record<number, 3 | 6>): Secuencia => ({ ...s, divisiones: Object.keys(divisiones).length ? divisiones : undefined });

// Lleva las notas a las casillas de `s`. `pierde`: dos cayeron en la misma.
export const encajar = (s: Secuencia, notas: Casilla[]) => {
  // Un inicio se queda dentro de su tiempo; un final puede caer en el borde.
  const acercar = (paso: number, esInicio: boolean) => {
    const t = ubicar(s, paso);
    const resto = Math.round((paso - t.inicio) / t.ancho) * t.ancho;
    return t.inicio + Math.min(resto, esInicio ? t.largo - t.ancho : t.largo);
  };
  const casillas: Casilla[] = [];
  let pierde = false;
  // Alguna nota cambió de casilla o se acortó.
  let altera = false;
  for (const c of [...notas].sort((a, b) => a.paso - b.paso)) {
    const paso = acercar(c.paso, true);
    const anterior = casillas.findLast(x => mismaFila(x, c));
    if (anterior?.paso === paso) {
      pierde = true;
      continue;
    }
    if (anterior) anterior.largo = Math.min(anterior.largo, paso - anterior.paso);
    const { ancho } = ubicar(s, paso);
    const largo = c.pieza ? ancho : Math.max(ancho, acercar(c.paso + c.largo, false) - paso);
    if (paso !== c.paso || (!c.pieza && largo < c.largo)) altera = true;
    casillas.push({ ...c, paso, largo });
  }
  return { casillas, pierde, altera };
};

// Cambia la división de los tiempos `desde` a `hasta`.
export const dividir = (s: Secuencia, desde: number, hasta: number, division: Division) => {
  const tiempos = tiemposDe(s);
  const divisiones = { ...s.divisiones };
  let cambia = false;
  for (let t = Math.max(0, desde); t <= Math.min(tiempos.length - 1, hasta); t++) {
    if (tiempos[t]!.largo !== PARTES_POR_TIEMPO || divisionDe(s, t) === division) continue;
    cambia = true;
    if (division === 4) delete divisiones[t];
    else divisiones[t] = division;
  }
  if (!cambia) return { secuencia: s, pierde: false };
  const nueva = conDivisiones(s, divisiones);
  const { casillas, pierde } = encajar(nueva, s.casillas);
  return { secuencia: { ...nueva, casillas }, pierde };
};

// Pone la pista en otro compás: cada uno conserva sus notas desde su inicio.
export const reacomodar = (s: Secuencia, mapa: Mapa | undefined) => {
  const compas = mapa && limpiarMapa(mapa);
  const antes = barras(s);
  const despues = barrasDe(compas, s.compases);
  const divisiones: Record<number, 3 | 6> = {};
  let viejo = 0;
  let nuevo = 0;
  antes.forEach((barra, i) => {
    despues[i]!.tiempos.forEach((t, k) => {
      const division = barra.tiempos[k] && s.divisiones?.[viejo + k];
      if (division && t.largo === PARTES_POR_TIEMPO) divisiones[nuevo + k] = division;
    });
    viejo += barra.tiempos.length;
    nuevo += despues[i]!.tiempos.length;
  });
  let pierde = false;
  const movidas = s.casillas.flatMap(c => {
    const i = antes.findLastIndex(b => b.inicio <= c.paso);
    const desde = antes[i]!;
    const hacia = despues[i]!;
    const dentro = c.paso - desde.inicio;
    if (dentro >= hacia.largo) {
      pierde = true;
      return [];
    }
    const paso = hacia.inicio + dentro;
    // El final también conserva su lugar dentro del compás en el que cae.
    const fin = c.paso + c.largo;
    const j = antes.findLastIndex(b => b.inicio < fin);
    const largo = Math.max(1, despues[j]!.inicio + Math.min(fin - antes[j]!.inicio, despues[j]!.largo) - paso);
    if (!c.pieza && largo < c.largo) pierde = true;
    return [{ ...c, paso, largo: c.pieza ? c.largo : largo }];
  });
  const base = conDivisiones({ ...s, compas }, divisiones);
  if (!compas) delete base.compas;
  const final = partesDe(base);
  const encajadas = encajar(base, movidas.map(c => ({ ...c, largo: Math.min(c.largo, final - c.paso) })));
  return { secuencia: { ...base, casillas: encajadas.casillas }, pierde: pierde || encajadas.pierde || encajadas.altera };
};

const limitarCompases = (compases: number) => Math.min(COMPASES_MAXIMOS, Math.max(1, Math.floor(compases) || 1));

const finDeCompas = (s: Secuencia, compases: number) => partesDe({ ...s, compases });

// Hay algo que se perdería al acortar.
export const casillasFuera = (s: Secuencia, compases: number) => s.casillas.some(c => c.paso >= finDeCompas(s, limitarCompases(compases)));

export const fijarCompases = (s: Secuencia, compases: number): Secuencia => {
  const nuevos = limitarCompases(compases);
  const fin = finDeCompas(s, nuevos);
  const tiempos = tiemposDe({ ...s, compases: nuevos }).length;
  const casillas = s.casillas.filter(c => c.paso < fin)
    // La que cabe entera se conserva tal cual: la selección la reconoce.
    .map(c => (c.paso + c.largo > fin ? { ...c, largo: fin - c.paso } : c));
  return conDivisiones({ ...s, compases: nuevos, casillas }, Object.fromEntries(Object.entries(s.divisiones ?? {}).filter(([t]) => Number(t) < tiempos)));
};

// Reparte cada tiempo de 4 casillas: la primera mitad se estira hasta, como mucho, dos tercios (tresillo).
export const conSwing = (casilla: number, swing: number) => {
  const mitad = 0.5 + swing / 600;
  const tiempo = Math.floor(casilla / 4);
  const resto = casilla / 4 - tiempo;
  return (tiempo + (resto < 0.5 ? resto * 2 * mitad : mitad + (resto - 0.5) * 2 * (1 - mitad))) * 4;
};

// Cuánto antes suena el golpe suave del flame, y con qué parte de la fuerza.
const FLAME = { antes: 0.03, fuerza: 0.4 };

const HUMANO = { segundos: 0.012, fuerza: 0.15 };

// Entre -1 y 1, y siempre el mismo para los mismos datos: el audio no cambia al regenerarlo.
const azar = (paso: number, sal: number) => {
  const x = Math.sin((paso + 1) * 12.9898 + sal * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

export const notasDe = (s: Secuencia, origen: 'teclado' | 'bateria', bpm: number, swing = 0) => {
  const parte = duracionDeParte(bpm);
  // El swing solo mueve los tiempos en semicorcheas.
  const sonarEn = (paso: number) => {
    const t = ubicar(s, paso);
    return t.largo === PARTES_POR_TIEMPO && divisionDe(s, t.i) === 4 ? t.inicio + conSwing((paso - t.inicio) / 3, swing) * 3 : paso;
  };
  // Lo guardado puede estar dañado o venir de otra versión.
  const sirve = (c: Casilla | null): c is Casilla =>
    !!c &&
    Number.isInteger(c.paso) && c.paso >= 0 && c.paso < partesDe(s) &&
    (origen === 'bateria' ? PIEZAS.some(x => x.id === c.pieza) : Number.isInteger(c.midi) && esDelPiano(c.midi!));
  return s.casillas
    .filter(sirve)
    .sort((a, b) => a.paso - b.paso)
    .flatMap((c): Nota | Nota[] => {
      const inicio = sonarEn(c.paso);
      // El tiempo depende solo del paso: lo simultáneo sigue junto y el orden no se invierte.
      const desvio = s.humanizar ? azar(c.paso, 0) * HUMANO.segundos : 0;
      const fila = c.pieza ? PIEZAS.findIndex(x => x.id === c.pieza) : c.midi!;
      const matiz = s.humanizar ? { matiz: 1 + azar(c.paso, fila + 1) * HUMANO.fuerza } : {};
      if (origen === 'bateria') {
        const golpe = { inicio: Math.max(0, inicio * parte + desvio), duracion: 0, pieza: c.pieza, fuerza: FUERZAS.some(f => f.valor === c.fuerza) ? c.fuerza! : 1, ...matiz };
        if (!c.flame) return golpe;
        // En el primer tiempo no hay sitio antes: ahí se atrasa el principal.
        const previo = Math.max(0, golpe.inicio - FLAME.antes);
        return [{ ...golpe, inicio: previo, fuerza: golpe.fuerza * FLAME.fuerza }, { ...golpe, inicio: Math.max(golpe.inicio, previo + FLAME.antes) }];
      }
      const fin = sonarEn(c.paso + Math.max(1, Math.min(c.largo, partesDe(s) - c.paso)));
      const fuerza = c.fuerza !== 1 && FUERZAS.some(f => f.valor === c.fuerza) ? { fuerza: c.fuerza } : {};
      return { inicio: Math.max(0, inicio * parte + desvio), duracion: (fin - inicio) * parte, midi: c.midi, ...fuerza, ...matiz };
    });
};

// Escribe copias del tramo justo después de él, alargando la pista si hace falta.
// `pisa`: había notas ahí. `recorta`: algo no cupo en un compás de otro largo.
export const copiarCompases = (s: Secuencia, desde: number, hasta: number, veces: number) => {
  const primero = Math.min(s.compases, Math.max(1, Math.floor(desde) || 1));
  const ultimo = Math.min(s.compases, Math.max(primero, Math.floor(hasta) || primero));
  const tramo = ultimo - primero + 1;
  const copias = Math.min(Math.max(1, Math.floor(veces) || 1), Math.floor((COMPASES_MAXIMOS - ultimo) / tramo));
  if (copias < 1) return { secuencia: s, pisa: false, recorta: false };
  const fin = ultimo + copias * tramo;
  const largo = { ...s, compases: Math.max(s.compases, fin) };
  const todas = barras(largo);
  const corte = todas[ultimo - 1]!.inicio + todas[ultimo - 1]!.largo;
  const tope = todas[fin - 1]!.inicio + todas[fin - 1]!.largo;
  // Los tiempos se numeran seguidos: el primero de cada compás.
  const primerTiempo = todas.map((_, i) => todas.slice(0, i).reduce((n, b) => n + b.tiempos.length, 0));
  const divisiones = { ...s.divisiones };
  const copiadas: Casilla[] = [];
  let recorta = false;
  for (let destino = ultimo; destino < fin; destino++) {
    const origen = primero - 1 + ((destino - ultimo) % tramo);
    const de = todas[origen]!;
    const a = todas[destino]!;
    a.tiempos.forEach((t, k) => {
      const division = t.largo === PARTES_POR_TIEMPO && de.tiempos[k]?.largo === PARTES_POR_TIEMPO ? s.divisiones?.[primerTiempo[origen]! + k] : undefined;
      if (division) divisiones[primerTiempo[destino]! + k] = division;
      else delete divisiones[primerTiempo[destino]! + k];
    });
    for (const c of s.casillas.filter(c => c.paso >= de.inicio && c.paso < de.inicio + de.largo)) {
      const dentro = c.paso - de.inicio;
      if (dentro >= a.largo) {
        recorta = true;
        continue;
      }
      const paso = a.inicio + dentro;
      const limite = a.largo === de.largo ? Math.min(tope, paso + corte - c.paso) : a.inicio + a.largo;
      if (!c.pieza && a.largo !== de.largo && c.largo > limite - paso) recorta = true;
      copiadas.push({ ...c, paso, largo: Math.min(c.largo, limite - paso) });
    }
  }
  const nueva = conDivisiones(largo, divisiones);
  const quedan = s.casillas.filter(c => c.paso < corte || c.paso >= tope).map(c => (c.paso < corte ? { ...c, largo: Math.min(c.largo, corte - c.paso) } : c));
  const encajadas = encajar(nueva, copiadas);
  return {
    secuencia: { ...nueva, casillas: [...quedan, ...encajadas.casillas] },
    pisa: s.casillas.some(c => c.paso >= corte && c.paso < tope),
    recorta: recorta || encajadas.pierde || encajadas.altera,
  };
};

// Hasta qué compás llegan las notas; 1 si no hay ninguna.
export const compasesEscritos = (s: Secuencia) => {
  const final = Math.max(0, ...s.casillas.map(c => c.paso + c.largo));
  return Math.max(1, barras(s).filter(b => b.inicio < final).length);
};

// Borra las notas del tramo sin cambiar el largo de la pista.
export const limpiarCompases = (s: Secuencia, desde: number, hasta: number): Secuencia => {
  const todas = barras(s);
  const inicio = todas[desde - 1]?.inicio ?? partesDe(s);
  const ultima = todas[Math.min(hasta, todas.length) - 1]!;
  const fin = ultima.inicio + ultima.largo;
  return {
    ...s,
    casillas: s.casillas.filter(c => c.paso < inicio || c.paso >= fin).map(c => (c.paso < inicio ? { ...c, largo: Math.min(c.largo, inicio - c.paso) } : c)),
  };
};
