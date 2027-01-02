// El archivo .ruthebeat: firma, largo de la cabecera, cabecera JSON y los audios seguidos.
import { PUNTOS_MAXIMOS } from './automacion';
import { KITS, PIEZAS } from './bateria';
import { LARGO_NOMBRE, PARTES_MAXIMAS } from './secciones';
import { barrasDe, COMPASES, type Mapa } from './compas';
import { leerEfectos } from './efectos';
import { INSTRUMENTOS } from './instrumentos';
import { PISTAS_MAXIMAS, type Pista, type Proyecto } from './proyecto';
import { actualizar, COMPASES_MAXIMOS, type Secuencia, MEDIDA, type Redoble } from './secuencia';
import type { Tramo } from './pedal';

export interface AudioGuardado {
  // La pista a la que pertenece.
  id: string;
  datos: Uint8Array<ArrayBuffer>;
  // Duración real: el MP3 añade silencio al principio y al final.
  segundos: number;
}

const FIRMA = [82, 84, 72, 66]; // "RTHB"
// La 1 medía las pistas escritas en semicorcheas; la 2 no tenía compases.
const VERSION = 3;
const NOTAS_MAXIMAS = 100_000;

export const empaquetar = (proyecto: Proyecto, audios: AudioGuardado[]) => {
  const cabecera = new TextEncoder().encode(JSON.stringify({ version: VERSION, proyecto, audios: audios.map(a => ({ id: a.id, bytes: a.datos.length, segundos: a.segundos })) }));
  const total = 8 + cabecera.length + audios.reduce((suma, a) => suma + a.datos.length, 0);
  const archivo = new Uint8Array(total);
  archivo.set(FIRMA);
  new DataView(archivo.buffer).setUint32(4, cabecera.length);
  let en = 8;
  for (const parte of [cabecera, ...audios.map(a => a.datos)]) {
    archivo.set(parte, en);
    en += parte.length;
  }
  return archivo;
};

// Todo lo que viene del archivo se comprueba; solo pasan los campos conocidos.
const exigir = (bien: unknown) => {
  if (!bien) throw new Error('Archivo no válido.');
};

const numero = (v: unknown, min: number, max: number) => {
  exigir(typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max);
  return v as number;
};

const entero = (v: unknown, min: number, max: number) => {
  exigir(Number.isInteger(v));
  return numero(v, min, max);
};

const texto = (v: unknown) => {
  exigir(typeof v === 'string' && v.trim() && v.length <= 100);
  return v as string;
};

const uno = <T>(v: unknown, opciones: readonly T[]) => {
  exigir(opciones.includes(v as T));
  return v as T;
};

const lista = (v: unknown, maximo: number) => {
  exigir(Array.isArray(v) && v.length <= maximo);
  return v as any[];
};

const siHay = <T>(v: unknown, leer: (v: any) => T) => (v === undefined ? undefined : leer(v));

// Sin campos vacíos: que el proyecto leído sea idéntico al guardado.
const limpio = <T extends object>(objeto: T) => Object.fromEntries(Object.entries(objeto).filter(([, v]) => v !== undefined)) as T;

const piezas = PIEZAS.map(p => p.id);
const midi = (v: unknown) => numero(v, 0, 127);

const leerNota = (n: any) =>
  limpio({
    inicio: numero(n?.inicio, 0, 600),
    duracion: numero(n.duracion, 0, 600),
    midi: siHay(n.midi, midi),
    pieza: siHay(n.pieza, v => uno(v, piezas)),
    fuerza: siHay(n.fuerza, v => numero(v, 0, 2)),
    matiz: siHay(n.matiz, v => numero(v, 0, 2)),
    tono: siHay(n.tono, v => numero(v, 0.5, 2)),
  });

const idsDeCompas = COMPASES.map(c => c.id);

const leerMapa = (v: any): Mapa =>
  limpio({
    general: uno(v?.general, idsDeCompas),
    cambios: siHay(v.cambios, cambios => {
      exigir(cambios && typeof cambios === 'object');
      return Object.fromEntries(Object.entries(cambios).map(([i, c]) => [entero(Number(i), 0, COMPASES_MAXIMOS - 1), uno(c, idsDeCompas)]));
    }),
  });

const leerDivisiones = (v: any, tiempos: number) => {
  exigir(v && typeof v === 'object');
  for (const [tiempo, division] of Object.entries(v)) {
    entero(Number(tiempo), 0, tiempos - 1);
    uno(division, [3, 6]);
  }
  return { ...v } as Secuencia['divisiones'];
};

// Los archivos de antes traen un interruptor; `actualizar` lo convierte.
const leerPedal = (v: any, fin: number): Tramo[] =>
  v === true
    ? (v as unknown as Tramo[])
    : lista(v, NOTAS_MAXIMAS).map(t => {
        exigir(Array.isArray(t) && t.length === 2);
        const desde = entero((t as any)[0], 0, fin - 1);
        return [desde, entero((t as any)[1], desde + 1, fin)];
      });

const leerRedoble = (v: any): Redoble =>
  typeof v === 'object'
    ? limpio({
        golpes: entero(v?.golpes, MEDIDA.golpes.min, MEDIDA.golpes.max),
        acento: numero(v.acento, MEDIDA.acento.min, MEDIDA.acento.max),
        final: siHay(v.final, f => uno(f, [true] as const)),
      })
    : uno(v, [true, 'cerrado'] as const);

const leerSecuencia = (s: any): Secuencia => {
  const compases = entero(s?.compases, 1, COMPASES_MAXIMOS);
  const partes = siHay(s.partes, v => uno(v, [12] as const));
  const compas = siHay(s.compas, leerMapa);
  const barras = barrasDe(compas, compases);
  const fin = barras.at(-1)!;
  const ultima = partes ? fin.inicio + fin.largo : compases * 16;
  return actualizar(limpio({
    partes,
    compases,
    compas,
    humanizar: siHay(s.humanizar, v => uno(v, [true] as const)),
    pedal: siHay(s.pedal, v => leerPedal(v, ultima)),
    divisiones: siHay(s.divisiones, v => leerDivisiones(v, barras.flatMap(b => b.tiempos).length)),
    casillas: lista(s.casillas, NOTAS_MAXIMAS).map(c =>
      limpio({
        paso: entero(c?.paso, 0, ultima - 1),
        largo: entero(c.largo, 1, ultima),
        pieza: siHay(c.pieza, v => uno(v, piezas)),
        midi: siHay(c.midi, midi),
        fuerza: siHay(c.fuerza, v => numero(v, 0, 2)),
        flame: siHay(c.flame, v => uno(v, [true] as const)),
        redoble: siHay(c.redoble, leerRedoble),
      }),
    ),
  }) as Secuencia);
};

const leerPista = (p: any): Pista =>
  limpio({
    id: texto(p?.id),
    nombre: texto(p.nombre),
    origen: uno(p.origen, ['teclado', 'bateria', 'archivo'] as const),
    volumen: numero(p.volumen, 0, 100),
    silenciada: uno(p.silenciada, [true, false]),
    sola: uno(p.sola, [true, false]),
    desfase: numero(p.desfase, -1000, 1000),
    notas: siHay(p.notas, v => lista(v, NOTAS_MAXIMAS).map(leerNota)),
    ajuste: siHay(p.ajuste, v => numero(v, 0, 4)),
    bpmAjuste: siHay(p.bpmAjuste, v => numero(v, 40, 240)),
    instrumento: siHay(p.instrumento, v => uno(v, INSTRUMENTOS.map(i => i.id))),
    kit: siHay(p.kit, v => uno(v, KITS.map(k => k.id))),
    efectos: siHay(p.efectos, v => (exigir(v && typeof v === 'object'), leerEfectos(JSON.stringify(v)))),
    paneo: siHay(p.paneo, v => numero(v, -100, 100)),
    secuencia: siHay(p.secuencia, leerSecuencia),
    puntos: siHay(p.puntos, v =>
      lista(v, PUNTOS_MAXIMOS).map((x: any) => ({ compas: numero(x?.compas, 0, 9999), volumen: numero(x.volumen, 0, 100), paneo: numero(x.paneo, -100, 100) })),
    ),
  });

const leerProyecto = (p: any): Proyecto => {
  const proyecto = limpio({
    id: texto(p?.id),
    nombre: texto(p.nombre),
    bpm: p.bpm === null ? null : numero(p.bpm, 40, 240),
    modificado: numero(p.modificado, 0, Number.MAX_SAFE_INTEGER),
    compas: siHay(p.compas, leerMapa),
    swing: siHay(p.swing, v => numero(v, 0, 100)),
    volumen: siHay(p.volumen, v => numero(v, 0, 100)),
    partes: siHay(p.partes, v =>
      lista(v, PARTES_MAXIMAS).map((x: any) => {
        const desde = numero(x?.desde, 0, 9999);
        return { desde, hasta: numero(x.hasta, desde, 9999), nombre: texto(x.nombre).slice(0, LARGO_NOMBRE) };
      }),
    ),
    pistas: lista(p.pistas, PISTAS_MAXIMAS).map(leerPista),
  });
  exigir(new Set(proyecto.pistas.map(x => x.id)).size === proyecto.pistas.length);
  // Una pista con notas vuelve a generar su audio; para eso necesita de qué tipo son.
  exigir(proyecto.pistas.every(x => (!x.notas && !x.secuencia) || (x.notas && x.origen !== 'archivo')));
  return proyecto;
};

export const desempaquetar = (archivo: Uint8Array) => {
  exigir(archivo.length > 8 && FIRMA.every((b, i) => archivo[i] === b));
  const largo = new DataView(archivo.buffer, archivo.byteOffset).getUint32(4);
  exigir(8 + largo <= archivo.length);
  const cabecera = JSON.parse(new TextDecoder().decode(archivo.subarray(8, 8 + largo)));
  exigir([1, 2, VERSION].includes(cabecera?.version));
  const proyecto = leerProyecto(cabecera.proyecto);
  let en = 8 + largo;
  const audios = lista(cabecera.audios, PISTAS_MAXIMAS).map((a): AudioGuardado => {
    const bytes = numero(a?.bytes, 1, archivo.length - en);
    const audio = { id: texto(a.id), datos: archivo.slice(en, en + bytes), segundos: numero(a.segundos, 0.1, 600) };
    en += bytes;
    return audio;
  });
  exigir(en === archivo.length);
  // Las pistas sin notas solo existen en su audio.
  exigir(proyecto.pistas.every(p => p.notas || audios.some(a => a.id === p.id)));
  return { proyecto, audios };
};
