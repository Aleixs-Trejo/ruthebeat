import * as Tone from 'tone';
import { cortaAbierto, KITS, PIEZAS, type Pieza } from '../lib/bateria';
import { EFECTOS, efectosIniciales } from '../lib/efectos';
import { INSTRUMENTO_INICIAL } from '../lib/instrumentos';
import { audible, sumarGolpe } from '../lib/mezcla';
import { ajustar, type Nota } from '../lib/notas';
import { nombreNota } from '../lib/piano';
import { PISTA_MAXIMA } from '../lib/pista';
import { normalizar, type Pista } from '../lib/proyecto';
import { cargarMuestras, crearBateria } from './bateria';
import { FABRICAS_EFECTOS } from './efectos';
import { crearInstrumento } from './instrumentos';

// Lo que sigue sonando tras la última nota: caída, eco y platillos.
const COLA = 4;

// Los efectos encendidos, en el mismo orden y con la misma suma que al tocar en vivo.
const cadena = async (pista: Pista) => {
  const estado = pista.efectos ?? efectosIniciales();
  const salida = new Tone.Gain().toDestination();
  const activos = EFECTOS.filter(({ id }) => estado[id]?.activo).map(({ id }) => {
    const efecto = FABRICAS_EFECTOS[id]();
    efecto.aplicar(estado[id].valores);
    return efecto;
  });
  // La reverb regenera su cola con retardo.
  if (activos.some(e => e.listo)) {
    await new Promise(listo => setTimeout(listo, 250));
    await Promise.all(activos.map(e => e.listo?.()));
  }
  let entrada: Tone.ToneAudioNode = salida;
  for (const efecto of [...activos].reverse()) {
    efecto.salida.connect(entrada);
    entrada = efecto.entrada;
  }
  return entrada;
};

// Genera audio sin que suene en los parlantes.
const fuera = async (hacer: () => Promise<void>, segundos: number) => {
  // Si algo falla dentro, Tone.Offline deja puesto el contexto de generar.
  const original = Tone.getContext();
  try {
    const audio = (await Tone.Offline(hacer, segundos, 2, original.sampleRate)).get()!;
    return [audio.getChannelData(0), audio.getChannelData(1)];
  } finally {
    Tone.setContext(original);
  }
};

// Con un nodo por golpe, generar una pista larga tarda decenas de segundos: cada golpe
// distinto se genera una sola vez y se suma en su sitio.
const renderizarBateria = async (pista: Pista, notas: Nota[], segundos: number) => {
  await cargarMuestras();
  const frecuencia = Tone.getContext().sampleRate;
  const distintos = new Map<string, { pieza: Pieza; fuerza: number; lugar: number }>();
  const golpes = notas
    .flatMap(n => {
      const pieza = PIEZAS.find(p => p.id === n.pieza);
      if (!pieza) return [];
      const fuerza = n.fuerza ?? 1;
      const clave = `${pieza.id}/${fuerza}`;
      if (!distintos.has(clave)) distintos.set(clave, { pieza, fuerza, lugar: distintos.size });
      return { pieza, lugar: distintos.get(clave)!.lugar, nivel: n.matiz ?? 1, tono: n.tono ?? 1, desde: Math.round(n.inicio * frecuencia) };
    })
    .sort((a, b) => a.desde - b.desde);

  let mezcla = [0, 1].map(() => new Float32Array(Math.ceil(segundos * frecuencia)));
  if (golpes.length) {
    // Todos seguidos en una sola generación, cada uno con sitio para su cola.
    const banco = await fuera(async () => {
      const bateria = crearBateria(Tone.getDestination());
      bateria.fijarKit(KITS.find(k => k.id === pista.kit) ?? KITS[0]!);
      for (const { pieza, fuerza, lugar } of distintos.values()) bateria.tocar(pieza, fuerza, lugar * COLA);
    }, distintos.size * COLA);
    const sitio = COLA * frecuencia;
    const muestras = [...distintos.values()].map(({ lugar }) => audible(banco.map(c => c.subarray(lugar * sitio, (lugar + 1) * sitio))));
    // El hi-hat cerrado o de pedal apaga al abierto que ya sonaba.
    const cierres = golpes.filter(g => cortaAbierto(g.pieza.id)).map(g => g.desde);
    let pausa = performance.now();
    for (const { pieza, lugar, desde, nivel, tono } of golpes) {
      const corte = pieza.id === 'hihat-abierto' ? cierres.find(c => c >= desde) : undefined;
      sumarGolpe(mezcla, muestras[lugar]!, desde, 0.02 * frecuencia, corte, nivel, tono);
      // Se deja respirar a la pantalla.
      if (performance.now() - pausa > 30) {
        await new Promise(seguir => setTimeout(seguir));
        pausa = performance.now();
      }
    }
  }

  // Los efectos van una sola vez, sobre la mezcla.
  const estado = pista.efectos ?? efectosIniciales();
  if (EFECTOS.some(({ id }) => estado[id]?.activo)) {
    const seca = Tone.getContext().createBuffer(2, mezcla[0]!.length, frecuencia);
    mezcla.forEach((canal, i) => seca.getChannelData(i).set(canal));
    mezcla = await fuera(async () => {
      const fuente = Tone.getContext().createBufferSource();
      fuente.buffer = seca;
      Tone.connect(fuente, await cadena(pista));
      fuente.start(0);
    }, segundos);
  }
  return { canales: normalizar(mezcla), frecuencia };
};

// Vuelve a tocar las notas de la pista sin sonar en los parlantes.
const renderizar = async (pista: Pista, bpm: number | null, largo: number) => {
  const notas: Nota[] = ajustar(pista.notas!, bpm, pista.ajuste ?? 0);
  const fin = Math.max(0, ...notas.map(n => n.inicio + n.duracion));
  const segundos = Math.min(PISTA_MAXIMA, Math.max(largo, fin + COLA));
  if (pista.origen === 'bateria') return renderizarBateria(pista, notas, segundos);
  const canales = await fuera(async () => {
    const instrumento = (await crearInstrumento(pista.instrumento ?? INSTRUMENTO_INICIAL)).connect(await cadena(pista));
    for (const n of notas) instrumento.triggerAttackRelease(nombreNota(n.midi!), Math.max(0.05, n.duracion), n.inicio, (n.fuerza ?? 1) * (n.matiz ?? 1));
  }, segundos);
  // Con acentos puede pasar del tope; el WAV lo recortaría.
  return { canales: normalizar(canales), frecuencia: Tone.getContext().sampleRate };
};

let cola: Promise<unknown> = Promise.resolve();

// Tone.Offline cambia el contexto global: lo que crea audio va de uno en uno.
export const enTurno = <T>(hacer: () => Promise<T>) => {
  const turno = cola.then(hacer, hacer);
  cola = turno.catch(() => {});
  return turno;
};

// largo: duración mínima, para que un patrón conserve sus silencios finales.
// vigente: lo que ya no interesa al llegar su turno no se genera.
export const generar = (pista: Pista, bpm: number | null, largo = 0, vigente = () => true) =>
  enTurno(async () => {
    if (!vigente()) throw new Error('Reemplazado por un cambio posterior.');
    return renderizar(pista, bpm, largo);
  });
