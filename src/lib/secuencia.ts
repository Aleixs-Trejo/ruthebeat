import { PIEZAS, type IdPieza } from './bateria';
import { barrasDe, limpiarMapa, type Mapa } from './compas';
import type { Nota } from './notas';
import { finDePedal, ponerTramo, recortarTramos, type Tramo } from './pedal';
import { esDelPiano } from './piano';

// El tiempo se mide en 12 partes: caben semicorcheas (3), tresillos (4) y seisillos (2).
export const PARTES_POR_TIEMPO = 12;
export type Division = 3 | 4 | 6;
// Redoble corto: cuántos golpes caben en la casilla, qué extremo se acentúa y cuánto (%).
export interface Medida {
  golpes: number;
  acento: number;
  final?: true;
}

export const MEDIDA = { golpes: { min: 2, max: 8 }, acento: { min: 0, max: 100 } };

// true es el normal.
export type Redoble = true | 'cerrado' | Medida;

export const FUERZAS = [
  // Solo se ofrece en batería.
  { valor: 0.25, nombre: 'Fantasma' },
  { valor: 0.5, nombre: 'Suave' },
  { valor: 1, nombre: 'Normal' },
  { valor: 1.4, nombre: 'Acento' },
];
// En 12/8 y muy lento pueden pasar de los 8 minutos: se comprueba al generar.
export const COMPASES_MAXIMOS = 256;

export interface Casilla {
  // Inicio y largo, en partes.
  paso: number;
  largo: number;
  pieza?: IdPieza;
  midi?: number;
  fuerza?: number;
  // Solo golpes de batería.
  flame?: boolean;
  redoble?: Redoble;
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
  // Teclado: dónde está pisado el pedal del piano.
  pedal?: Tramo[];
}

type Lugar = Omit<Casilla, 'largo'>;

export const secuenciaVacia = (): Secuencia => ({ compases: 1, casillas: [], partes: 12 });

// Antes se guardaba en semicorcheas.
export const actualizar = (s: Secuencia): Secuencia => {
  const nueva: Secuencia = s.partes === 12 ? s : { ...s, partes: 12, casillas: s.casillas.map(c => c && { ...c, paso: c.paso * 3, largo: c.largo * 3 }) };
  // Antes era un interruptor: se soltaba al final de cada compás.
  return (nueva.pedal as unknown) === true ? { ...nueva, pedal: barras(nueva).map(b => [b.inicio, b.inicio + b.largo]) } : nueva;
};

// Sin tramos no queda ni la clave.
export const conPedal = <T extends Secuencia>(s: T, tramos: Tramo[]): T => {
  const { pedal: _, ...resto } = s;
  return (tramos.length ? { ...resto, pedal: tramos } : resto) as T;
};

// Se piden una vez por nota: con cientos de compases, rehacerlas cada vez traba.
const calculadas = new WeakMap<Secuencia, ReturnType<typeof barrasDe>>();

export const barras = (s: Secuencia) => {
  let listas = calculadas.get(s);
  if (!listas) calculadas.set(s, (listas = barrasDe(s.compas, s.compases)));
  return listas;
};

const planos = new WeakMap<Secuencia, ReturnType<typeof barrasDe>[number]['tiempos']>();

export const tiemposDe = (s: Secuencia) => {
  let listos = planos.get(s);
  if (!listos) planos.set(s, (listos = barras(s).flatMap(b => b.tiempos)));
  return listos;
};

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
  // Cada trozo de pedal se queda en su compás, a la misma distancia del inicio.
  let pedal: Tramo[] = [];
  antes.forEach((barra, i) => {
    for (const [a, b] of s.pedal ?? []) {
      const desde = Math.max(a, barra.inicio) - barra.inicio;
      const hasta = Math.min(b, barra.inicio + barra.largo) - barra.inicio;
      const hacia = despues[i]!;
      if (hasta > desde && desde < hacia.largo) pedal = ponerTramo(pedal, hacia.inicio + desde, hacia.inicio + Math.min(hasta, hacia.largo));
    }
  });
  const base = conPedal(conDivisiones({ ...s, compas }, divisiones), pedal);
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
  return conDivisiones(conPedal({ ...s, compases: nuevos, casillas }, recortarTramos(s.pedal ?? [], fin)), Object.fromEntries(Object.entries(s.divisiones ?? {}).filter(([t]) => Number(t) < tiempos)));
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

// Segundos entre rebotes, cuánto más fuerte abre el redoble y cuánto varían los demás.
const REDOBLE = { cada: 0.045, cerrado: 0.035, primero: 1.2, segundo: 0.8, resto: 0.64, desvio: 0.005, fuerza: 0.04, tono: 0.025 };

// El primero abre el redoble, el segundo baja y los demás bajan más.
const volumen = (n: number, azaroso: number) => (n ? (n === 1 ? REDOBLE.segundo : REDOBLE.resto) * (1 + azaroso * REDOBLE.fuerza) : REDOBLE.primero);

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
  const validas = s.casillas.filter(sirve).sort((a, b) => a.paso - b.paso);
  // Las casillas seguidas con redoble, de la misma pieza, son un solo redoble.
  const redobles = validas.filter(c => c.redoble === true || c.redoble === 'cerrado');
  const terminaEn = new Map(redobles.map(c => [`${c.pieza}:${c.redoble}:${c.paso + c.largo}`, c]));
  const empiezaEn = new Set(redobles.map(c => `${c.pieza}:${c.redoble}:${c.paso}`));
  const cabezaDe = (c: Casilla) => {
    let cabeza = c;
    for (let previa; (previa = terminaEn.get(`${c.pieza}:${c.redoble}:${cabeza.paso}`)) && previa.paso < cabeza.paso; ) cabeza = previa;
    return cabeza;
  };
  // Hasta dónde deja el pedal: donde se suelta o la siguiente vez que suena la misma nota.
  const sostenida = (c: Casilla) => {
    const suelta = finDePedal(s.pedal, c.paso);
    if (!suelta) return 0;
    const otra = validas.find(x => x.midi === c.midi && x.paso > c.paso);
    return Math.min(suelta, otra?.paso ?? Infinity, partesDe(s));
  };
  return validas
    .flatMap((c): Nota | Nota[] => {
      const inicio = sonarEn(c.paso);
      // El tiempo depende solo del paso: lo simultáneo sigue junto y el orden no se invierte.
      const desvio = s.humanizar ? azar(c.paso, 0) * HUMANO.segundos : 0;
      const fila = c.pieza ? PIEZAS.findIndex(x => x.id === c.pieza) : c.midi!;
      const matiz = s.humanizar ? { matiz: 1 + azar(c.paso, fila + 1) * HUMANO.fuerza } : {};
      if (origen === 'bateria') {
        const golpe = { inicio: Math.max(0, inicio * parte + desvio), duracion: 0, pieza: c.pieza, fuerza: FUERZAS.some(f => f.valor === c.fuerza) ? c.fuerza! : 1, ...matiz };
        // Un redoble son rebotes a paso fijo desde su primera casilla; ninguno suena igual a otro.
        const rebotar = () => {
          const cabeza = cabezaDe(c);
          const desde = sonarEn(cabeza.paso) * parte;
          const dura = sonarEn(c.paso + c.largo) * parte - desde;
          // Una casilla suelta y corta igual da dos golpes.
          const suelta = cabeza === c && !empiezaEn.has(`${c.pieza}:${c.redoble}:${c.paso + c.largo}`);
          const paso = c.redoble === 'cerrado' ? REDOBLE.cerrado : REDOBLE.cada;
          const cada = suelta ? Math.min(paso, dura / 2) : paso;
          const empuje = s.humanizar ? azar(cabeza.paso, 0) * HUMANO.segundos : 0;
          const base = s.humanizar ? 1 + azar(cabeza.paso, fila + 1) * HUMANO.fuerza : 1;
          const golpes: Nota[] = [];
          for (let n = Math.ceil((inicio * parte - desde) / cada - 1e-6); n * cada < dura - 1e-6; n++) {
            const suyo = (sal: number) => azar(cabeza.paso, fila * 100 + n * 3 + sal);
            golpes.push({
              ...golpe,
              inicio: Math.max(0, desde + empuje + n * cada + (n ? suyo(1) * REDOBLE.desvio : 0)),
              matiz: base * volumen(n, suyo(2)),
              tono: n ? 1 + suyo(3) * REDOBLE.tono : 1,
            });
          }
          return golpes;
        };
        // A medida: golpes fijos dentro de la casilla y uno de los extremos acentuado.
        const repartir = ({ golpes: cuantos, acento, final }: Medida) => {
          const dura = (sonarEn(c.paso + c.largo) - inicio) * parte;
          return Array.from({ length: cuantos }, (_, n): Nota => {
            const suyo = (sal: number) => azar(c.paso, fila * 100 + n * 3 + sal);
            return {
              ...golpe,
              inicio: golpe.inicio + (dura * n) / cuantos + (n ? suyo(1) * REDOBLE.desvio : 0),
              matiz: (golpe.matiz ?? 1) * REDOBLE.segundo * (n === (final ? cuantos - 1 : 0) ? 1 + acento / 100 : 1 + suyo(2) * REDOBLE.fuerza),
              tono: n ? 1 + suyo(3) * REDOBLE.tono : 1,
            };
          });
        };
        const golpes: Nota[] = typeof c.redoble === 'object' ? repartir(c.redoble) : c.redoble ? rebotar() : [golpe];
        if (!c.flame || !golpes.length) return golpes;
        // En el primer tiempo no hay sitio antes: ahí se atrasa el principal.
        const previo = Math.max(0, golpe.inicio - FLAME.antes);
        return [{ ...golpe, inicio: previo, fuerza: golpe.fuerza * FLAME.fuerza }, { ...golpes[0]!, inicio: Math.max(golpe.inicio, previo + FLAME.antes) }, ...golpes.slice(1)];
      }
      const fin = sonarEn(Math.max(c.paso + Math.max(1, Math.min(c.largo, partesDe(s) - c.paso)), sostenida(c)));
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
  let pedal = s.pedal ?? [];
  for (let destino = ultimo; destino < fin; destino++) {
    const origen = primero - 1 + ((destino - ultimo) % tramo);
    const de = todas[origen]!;
    const a = todas[destino]!;
    a.tiempos.forEach((t, k) => {
      const division = t.largo === PARTES_POR_TIEMPO && de.tiempos[k]?.largo === PARTES_POR_TIEMPO ? s.divisiones?.[primerTiempo[origen]! + k] : undefined;
      if (division) divisiones[primerTiempo[destino]! + k] = division;
      else delete divisiones[primerTiempo[destino]! + k];
    });
    // El pedal del compás copiado reemplaza al del destino.
    pedal = ponerTramo(pedal, a.inicio, a.inicio + a.largo).filter(([x, y]) => x !== a.inicio || y !== a.inicio + a.largo);
    for (const [x, y] of s.pedal ?? []) {
      const desde = Math.max(x, de.inicio) - de.inicio;
      const hasta = Math.min(y, de.inicio + de.largo, de.inicio + a.largo) - de.inicio;
      if (hasta > desde) pedal = ponerTramo(pedal, a.inicio + desde, a.inicio + hasta);
    }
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
  const nueva = conPedal(conDivisiones(largo, divisiones), pedal);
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
