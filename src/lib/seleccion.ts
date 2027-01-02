import { PIEZAS, type IdPieza } from './bateria';
import { esDelPiano, MIDI_MAX, MIDI_MIN } from './piano';
import { alargar, celdasDe, COMPASES_MAXIMOS, encajar, fijarCompases, partesDe, type Casilla, type Secuencia } from './secuencia';

// Batería: el lugar en PIEZAS. Teclado: -midi, porque lo agudo va arriba.
export const filaDe = ({ pieza, midi }: { pieza?: IdPieza; midi?: number }) => (pieza ? PIEZAS.findIndex(p => p.id === pieza) : -midi!);

// pasoHasta no se incluye; las filas sí.
export interface Recuadro {
  pasoDesde: number;
  pasoHasta: number;
  filaDesde: number;
  filaHasta: number;
}

export interface Portapapeles {
  ancho: number;
  notas: { dPaso: number; dFila: number; largo: number; fuerza?: number; flame?: boolean; redoble?: Casilla['redoble'] }[];
}

export const enRecuadro = (s: Secuencia, r: Recuadro) =>
  s.casillas.filter(c => c.paso < r.pasoHasta && c.paso + c.largo > r.pasoDesde && filaDe(c) >= r.filaDesde && filaDe(c) <= r.filaHasta);

// Hasta el inicio y el final reales de las notas elegidas: la copia no cae sobre el original.
export const abarcar = (r: Recuadro, notas: Casilla[]): Recuadro => ({
  ...r,
  pasoDesde: Math.min(r.pasoDesde, ...notas.map(c => c.paso)),
  pasoHasta: Math.max(r.pasoHasta, ...notas.map(c => c.paso + c.largo)),
});

export const todo = (s: Secuencia): Recuadro | undefined => {
  if (!s.casillas.length) return;
  const filas = s.casillas.map(filaDe);
  return { pasoDesde: 0, pasoHasta: partesDe(s), filaDesde: Math.min(...filas), filaHasta: Math.max(...filas) };
};

// Una nota que empieza antes del recuadro da un dPaso negativo: se mueve entera.
export const copiar = (notas: Casilla[], r: Recuadro): Portapapeles => ({
  ancho: r.pasoHasta - r.pasoDesde,
  notas: notas.map(c => ({ dPaso: c.paso - r.pasoDesde, dFila: filaDe(c) - r.filaDesde, largo: c.largo, ...(c.fuerza && { fuerza: c.fuerza }), ...(c.flame && { flame: c.flame }), ...(c.redoble && { redoble: c.redoble }) })),
});

export const quitar = <T extends Secuencia>(s: T, notas: Casilla[]): T => ({ ...s, casillas: s.casillas.filter(c => !notas.includes(c)) });

export const pegar = (s: Secuencia, p: Portapapeles, paso: number, fila: number, origen: 'teclado' | 'bateria') => {
  const limite = partesDe({ ...s, compases: COMPASES_MAXIMOS });
  // Alguna nota se acortó en el tope de la pista más larga.
  let recorta = false;
  const caben = p.notas.flatMap(({ dPaso, dFila, largo, fuerza, flame, redoble }): Casilla[] => {
    const donde = paso + dPaso;
    const f = fila + dFila;
    const pieza = origen === 'bateria' ? PIEZAS[f]?.id : undefined;
    if (donde < 0 || donde >= limite || (origen === 'bateria' ? !pieza : !esDelPiano(-f))) return [];
    recorta ||= !pieza && largo > limite - donde;
    return [{ paso: donde, largo: Math.min(largo, limite - donde), ...(pieza ? { pieza } : { midi: -f }), ...(fuerza && { fuerza }), ...(flame && { flame }), ...(redoble && { redoble }) }];
  });
  // Solo se alarga hasta donde empieza o termina lo pegado.
  const final = Math.max(0, ...caben.map(c => c.paso + (c.pieza ? 1 : c.largo)));
  let compases = s.compases;
  while (compases < COMPASES_MAXIMOS && partesDe({ ...s, compases }) < final) compases++;
  const base = compases === s.compases ? s : fijarCompases(s, compases);
  const { casillas: pegadas, pierde, altera } = encajar(base, caben);
  const quedan = base.casillas.flatMap(c => {
    const encima = pegadas.filter(n => filaDe(n) === filaDe(c) && n.paso < c.paso + c.largo && n.paso + n.largo > c.paso);
    if (!encima.length) return [c];
    const corte = Math.min(...encima.map(n => n.paso));
    return corte > c.paso ? [{ ...c, largo: corte - c.paso }] : [];
  });
  return { secuencia: { ...base, casillas: [...quedan, ...pegadas] }, pegadas, descarta: caben.length < p.notas.length || recorta, pierde, ajusta: altera };
};

// Recorta un movimiento para que ninguna nota se salga. limite: la última parte posible.
export const frenar = (notas: Casilla[], dPaso: number, dFila: number, origen: 'teclado' | 'bateria', limite: number) => {
  const filas = notas.map(filaDe);
  const [primera, ultima] = origen === 'bateria' ? [0, PIEZAS.length - 1] : [-MIDI_MAX, -MIDI_MIN];
  const entre = (valor: number, minimo: number, maximo: number) => Math.min(maximo, Math.max(minimo, valor)) + 0;
  return {
    dPaso: entre(dPaso, -Math.min(...notas.map(c => c.paso)), limite - Math.max(...notas.map(c => c.paso + c.largo))),
    dFila: entre(dFila, primera - Math.min(...filas), ultima - Math.max(...filas)),
  };
};

// Cambia la fuerza, el flame o el redoble. Devuelve las notas nuevas para que sigan elegidas.
export const conGolpe = (s: Secuencia, elegidas: Casilla[], cambio: Pick<Casilla, 'fuerza' | 'flame' | 'redoble'>) => {
  const notas: Casilla[] = [];
  const casillas = s.casillas.map(c => {
    if (!elegidas.includes(c)) return c;
    const nueva = { ...c, ...cambio };
    // Lo normal no se guarda.
    if (nueva.fuerza === 1) delete nueva.fuerza;
    if (!nueva.flame) delete nueva.flame;
    if (!nueva.redoble) delete nueva.redoble;
    notas.push(nueva);
    return nueva;
  });
  return { secuencia: { ...s, casillas }, notas };
};

// Una casilla más o menos a cada nota elegida; no pasa de la siguiente ni baja de una.
export const estirar = (s: Secuencia, notas: Casilla[], sentido: 1 | -1) => {
  const celdas = celdasDe(s);
  let secuencia = s;
  const nuevas = notas.map(n => {
    const lugar = { midi: n.midi, pieza: n.pieza, paso: n.paso };
    const ultima = celdas.findLastIndex(c => c.paso < n.paso + n.largo);
    const destino = celdas[ultima + sentido];
    if (destino && destino.paso >= n.paso) secuencia = alargar(secuencia, lugar, destino.paso);
    return secuencia.casillas.find(c => c.midi === n.midi && c.pieza === n.pieza && c.paso === n.paso)!;
  });
  return { secuencia, notas: nuevas };
};
