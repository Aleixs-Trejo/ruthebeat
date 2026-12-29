import { atom } from 'nanostores';
import { activarAudio } from '../audio/motor';
import { ahora, cargarAudio, fijarVolumenPista, sonarPista } from '../audio/pista';
import { aWav, canalesDe, cargarPistas, mezclaDe } from '../audio/proyecto';
import { descargar } from '../lib/descarga';
import { codificarWav, limpiarNombre, picos } from '../lib/grabacion';
import { codificarMp3 } from '../lib/mp3';
import { PISTA_MAXIMA } from '../lib/pista';
import { nuevoProyecto, PISTAS_MAXIMAS, type Pista, type Proyecto } from '../lib/proyecto';
import { borrar, guardar, guardarPista, listar, obtener, quitarPista, reemplazarPista } from '../repositories/proyectos';
import { generar } from '../audio/render';
import { avisar } from './toast';

const TAMANO_MAXIMO = 200 * 1024 * 1024;
const BARRAS = 160;

export const rutaEstudio = (id?: string) => `${import.meta.env.BASE_URL}studio/${id ? `?proyecto=${id}` : ''}`;

export const $proyectos = atom<Proyecto[] | null>(null);
export const $proyecto = atom<Proyecto | null>(null);
export const $ondas = atom<Record<string, number[]>>({});
export const $mezcla = atom<{ buffer: AudioBuffer; onda: number[] } | null>(null);
export const $posicion = atom(0);
export const $sonando = atom(false);
export const $ocupado = atom(false);

let buffers = new Map<string, AudioBuffer>();
let detenerBase: (() => void) | undefined;
let ancla = 0;

export const posicionActual = () => Math.max(0, ahora() - ancla);

export const detener = () => {
  if (detenerBase) $posicion.set(posicionActual());
  detenerBase?.();
  detenerBase = undefined;
  $sonando.set(false);
};

export const reproducir = async () => {
  const mezcla = $mezcla.get();
  if (!mezcla) return;
  await activarAudio();
  detener();
  const { duration } = mezcla.buffer;
  const desde = $posicion.get() < duration - 0.05 ? $posicion.get() : 0;
  ancla = ahora() + 0.1 - desde;
  fijarVolumenPista(100);
  detenerBase = sonarPista(mezcla.buffer, desde, { inicio: 0, fin: duration }, false, ahora() + 0.1, () => {
    detenerBase = undefined;
    $sonando.set(false);
    $posicion.set(0);
  });
  $sonando.set(true);
};

export const buscar = (segundos: number) => {
  const seguia = $sonando.get();
  detener();
  $posicion.set(Math.max(0, Math.min($mezcla.get()?.buffer.duration ?? 0, segundos)));
  if (seguia) void reproducir();
};

const refrescar = async (nuevo: Proyecto) => {
  // Se publica antes de esperar: el siguiente cambio debe partir de este y no del anterior.
  $proyecto.set(nuevo);
  await cargarPistas(nuevo, buffers);
  const proyecto = $proyecto.get()!;
  const ondas = { ...$ondas.get() };
  for (const { id } of proyecto.pistas) ondas[id] ??= picos(canalesDe(buffers.get(id)!), BARRAS);
  $ondas.set(ondas);
  const buffer = mezclaDe(proyecto, buffers);
  $mezcla.set(buffer && { buffer, onda: picos(canalesDe(buffer), BARRAS) });
};

// El almacenamiento puede estar lleno o bloqueado (modo privado).
const intentar = async (hacer: () => Promise<unknown>, mensaje = 'No se pudo guardar en este dispositivo.') => {
  try {
    await hacer();
  } catch {
    avisar(mensaje);
  }
};

export const cargarEstudio = (id: string | null) =>
  intentar(async () => {
    buffers = new Map();
    if (!id) return $proyectos.set(await listar());
    const proyecto = await obtener(id);
    if (!proyecto) return location.replace(rutaEstudio());
    await refrescar(proyecto);
  }, 'No se pudo abrir el Estudio en este navegador.');

export const crearProyecto = (nombre: string) =>
  intentar(async () => {
    const proyecto = nuevoProyecto(nombre, Date.now());
    await guardar(proyecto);
    void navigator.storage?.persist?.();
    location.assign(rutaEstudio(proyecto.id));
  });

export const borrarProyecto = (id: string) =>
  intentar(async () => {
    await borrar(id);
    $proyectos.set(await listar());
  });

export const cambiarProyecto = (cambio: Partial<Pick<Proyecto, 'nombre' | 'bpm' | 'pistas'>>) => {
  const actual = $proyecto.get()!;
  const proyecto = { ...actual, ...cambio, modificado: Date.now() };
  $proyecto.set(proyecto);
  return intentar(async () => {
    await guardar(proyecto);
    // El nombre y el BPM no cambian lo que suena.
    if (!cambio.pistas) return;
    detener();
    await refrescar($proyecto.get()!);
  });
};

export const cambiarPista = (id: string, cambio: Partial<Pista>) =>
  cambiarProyecto({ pistas: $proyecto.get()!.pistas.map(p => (p.id === id ? { ...p, ...cambio } : p)) });

// Ajuste, instrumento o kit de una pista de notas: hay que volver a generar su audio.
export const regenerarPista = async (id: string, cambio: Pick<Pista, 'ajuste' | 'instrumento' | 'kit'>) => {
  const proyecto = $proyecto.get()!;
  if ($ocupado.get()) return;
  detener();
  $ocupado.set(true);
  await intentar(async () => {
    const pista = { ...proyecto.pistas.find(p => p.id === id)!, ...cambio };
    const { canales, frecuencia } = await generar(pista, proyecto.bpm);
    if (!(await reemplazarPista(proyecto.id, pista, aWav(canales, frecuencia)))) throw new Error();
    buffers.delete(id);
    const ondas = { ...$ondas.get() };
    delete ondas[id];
    $ondas.set(ondas);
    await refrescar((await obtener(proyecto.id))!);
  }, 'No se pudo generar el audio. La pista quedó como estaba.');
  $ocupado.set(false);
};

export const borrarPista = (id: string) =>
  intentar(async () => {
    detener();
    const proyecto = $proyecto.get()!;
    await quitarPista(proyecto.id, id);
    await refrescar((await obtener(proyecto.id))!);
  });

export const cargarArchivo = async (archivo: File) => {
  const proyecto = $proyecto.get()!;
  if (proyecto.pistas.length >= PISTAS_MAXIMAS) return avisar(`El proyecto admite ${PISTAS_MAXIMAS} pistas.`);
  if (archivo.size > TAMANO_MAXIMO) return avisar('El archivo es demasiado grande (máximo 200 MB).');
  detener();
  $ocupado.set(true);
  let buffer: AudioBuffer | undefined;
  try {
    buffer = await cargarAudio(archivo);
  } catch {
    avisar('No se pudo leer el audio de ese archivo.');
  }
  if (buffer && buffer.duration > PISTA_MAXIMA) avisar('La pista puede durar como máximo 8 minutos.');
  else if (buffer && buffer.duration < 1) avisar('La pista es demasiado corta.');
  else if (buffer) {
    const audio = aWav(canalesDe(buffer), buffer.sampleRate);
    const pista: Pista = { id: crypto.randomUUID(), nombre: archivo.name.slice(0, 40), origen: 'archivo', volumen: 80, silenciada: false, sola: false, desfase: 0 };
    await intentar(async () => {
      if (!(await guardarPista(proyecto.id, pista, audio))) throw new Error();
      await refrescar((await obtener(proyecto.id))!);
    });
  }
  $ocupado.set(false);
};

export const exportar = async (formato: 'mp3' | 'wav') => {
  const mezcla = $mezcla.get();
  if (!mezcla) return;
  $ocupado.set(true);
  await intentar(async () => {
    const { buffer } = mezcla;
    const canales = canalesDe(buffer);
    const partes = formato === 'mp3' ? await codificarMp3(canales, buffer.sampleRate) : [codificarWav(canales, buffer.sampleRate)];
    descargar(new Blob(partes, { type: formato === 'mp3' ? 'audio/mpeg' : 'audio/wav' }), `${limpiarNombre($proyecto.get()!.nombre, 'ruthebeat')}.${formato}`);
    avisar('Guardado. Búscalo en tus descargas.');
  }, 'No se pudo crear el archivo.');
  $ocupado.set(false);
};
