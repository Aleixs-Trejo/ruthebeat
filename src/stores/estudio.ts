import { atom } from 'nanostores';
import { activarAudio } from '../audio/motor';
import { desdeEn, enSeccion } from '../lib/cancion';
import { ahora, alargar, cargarAudio, fijarVolumenPista, sonarPista } from '../audio/pista';
import { aWav, canalesDe, cargarPistas, mezclaDe } from '../audio/proyecto';
import { descargar } from '../lib/descarga';
import { codificarWav, limpiarNombre, picos } from '../lib/grabacion';
import { codificarMp3 } from '../lib/mp3';
import { PISTA_MAXIMA } from '../lib/pista';
import { KITS } from '../lib/bateria';
import { INSTRUMENTO_INICIAL } from '../lib/instrumentos';
import { limpiarMapa, type Mapa } from '../lib/compas';
import { duracionDe, notasDe, reacomodar, secuenciaVacia } from '../lib/secuencia';
import { aMidi } from '../lib/midi';
import { audibles, fundir, nuevoProyecto, PISTAS_MAXIMAS, type Pista, type Proyecto } from '../lib/proyecto';
import { borrar, cambiarDatos, cambiarDatosDePista, guardar, guardarConAudio, guardarPista, listar, obtener, quitarPista, reemplazarPista, duplicarPista as copiarPista, moverPista as cambiarOrden, leerAudio, reponerPista } from '../repositories/proyectos';
import { generar } from '../audio/render';
import { confirmar } from './confirmacion';
import { avisar } from './toast';
import { anotar, olvidarPasos } from './pasos';

const TAMANO_MAXIMO = 200 * 1024 * 1024;
const BARRAS = 160;

export const rutaEstudio = (id?: string) => `${import.meta.env.BASE_URL}studio/${id ? `?proyecto=${id}` : ''}`;

export const $proyectos = atom<Proyecto[] | null>(null);
export const $proyecto = atom<Proyecto | null>(null);
export const $ondas = atom<Record<string, number[]>>({});
// tope: las pistas sumadas pasaban del máximo y actuó el limitador.
export const $mezcla = atom<{ buffer: AudioBuffer; onda: number[]; tope: boolean } | null>(null);
export const $posicion = atom(0);
export const $sonando = atom(false);
export const $ocupado = atom(false);
// El tramo que se repite, en segundos. No se guarda con el proyecto.
export const $seccion = atom<{ inicio: number; fin: number } | null>(null);

let buffers = new Map<string, AudioBuffer>();
let detenerBase: (() => void) | undefined;
let ancla = 0;
let partida = 0;

export const canalesDePista = (id: string) => {
  const buffer = buffers.get(id);
  return buffer && { canales: canalesDe(buffer), frecuencia: buffer.sampleRate };
};

// La mezcla sin una pista, para tocarla encima.
export const fondoSin = (id: string) => {
  const proyecto = $proyecto.get()!;
  return mezclaDe({ ...proyecto, pistas: proyecto.pistas.map(p => (p.id === id ? { ...p, silenciada: true, sola: false } : p)) }, buffers, true);
};

export const posicionActual = () => {
  const seccion = $seccion.get();
  const segundo = Math.max(partida, ahora() - ancla);
  return seccion ? enSeccion(segundo, seccion) : segundo;
};

export const detener = () => {
  if (detenerBase) $posicion.set(posicionActual());
  detenerBase?.();
  detenerBase = undefined;
  $sonando.set(false);
};

export const reproducir = async () => {
  const mezcla = $mezcla.get();
  // Mientras se genera audio, el contexto de Tone no es el de la pantalla.
  if (!mezcla || $ocupado.get()) return;
  await activarAudio();
  detener();
  const { duration } = mezcla.buffer;
  const seccion = $seccion.get();
  const desde = seccion ? desdeEn($posicion.get(), seccion) : $posicion.get() < duration - 0.05 ? $posicion.get() : 0;
  partida = desde;
  ancla = ahora() + 0.1 - desde;
  fijarVolumenPista(100);
  const buffer = seccion ? alargar(mezcla.buffer, seccion.fin) : mezcla.buffer;
  detenerBase = sonarPista(buffer, desde, seccion ?? { inicio: 0, fin: duration }, !!seccion, ahora() + 0.1, () => {
    detenerBase = undefined;
    $sonando.set(false);
    $posicion.set(0);
  });
  $sonando.set(true);
};

export const fijarSeccion = (seccion: { inicio: number; fin: number } | null) => {
  const seguia = $sonando.get();
  // Antes de cambiarla: la posición se lee con la sección que está sonando.
  detener();
  $seccion.set(seccion);
  if (seguia) void reproducir();
};

export const buscar = (segundos: number) => {
  if ($ocupado.get()) return;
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
  const buffer = mezclaDe(proyecto, buffers, true);
  $mezcla.set(buffer && { buffer, onda: picos(canalesDe(buffer), BARRAS), tope: canalesDe(buffer).some(c => c.some(m => Math.abs(m) >= 0.999)) });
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
    olvidarPasos();
    if (!id) return $proyectos.set(await listar());
    const proyecto = await obtener(id);
    if (!proyecto) return location.replace(rutaEstudio());
    await refrescar(proyecto);
  }, 'No se pudo abrir el Estudio. Cierra las otras pestañas de la app y recarga.');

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

// Se muestra al instante y se guarda solo lo cambiado; después se relee, por si hubo cambios en otra pestaña.
const guardarCambio = (nuevo: Proyecto, hacer: () => Promise<boolean>, remezclar: boolean) => {
  $proyecto.set({ ...nuevo, modificado: Date.now() });
  return intentar(async () => {
    const guardado = await hacer();
    const actual = await obtener(nuevo.id);
    if (!actual) return location.replace(rutaEstudio());
    if (!guardado) avisar('Esa pista ya no existe: se actualizó el proyecto.');
    if (guardado && !remezclar) return;
    detener();
    await refrescar(actual);
  });
};

export const cambiarProyecto = (cambio: Partial<Pick<Proyecto, 'nombre' | 'bpm' | 'swing' | 'volumen' | 'compas' | 'partes'>>) => {
  const actual = $proyecto.get()!;
  // El nombre, el BPM, el swing, el compás y las partes no cambian lo que ya está generado.
  return guardarCambio({ ...actual, ...cambio }, () => cambiarDatos(actual.id, cambio), cambio.volumen !== undefined || (('bpm' in cambio || 'compas' in cambio) && actual.pistas.some(p => p.puntos)));
};

const escribirEnPista = (id: string, cambio: Partial<Pista>) => {
  const actual = $proyecto.get()!;
  const pistas = actual.pistas.map(p => (p.id === id ? { ...p, ...cambio } : p));
  return guardarCambio({ ...actual, pistas }, () => cambiarDatosDePista(actual.id, id, cambio), true);
};

export const cambiarPista = (id: string, cambio: Partial<Pista>) => {
  const pista = $proyecto.get()!.pistas.find(p => p.id === id);
  if (!pista) return;
  const antes = Object.fromEntries(Object.keys(cambio).map(clave => [clave, pista[clave as keyof Pista]])) as Partial<Pista>;
  if (JSON.stringify(antes) !== JSON.stringify(cambio)) anotar({ deshacer: () => escribirEnPista(id, antes), rehacer: () => escribirEnPista(id, cambio) });
  return escribirEnPista(id, cambio);
};

export const cambiarVolumenGeneral = (volumen: number) => {
  const antes = $proyecto.get()!.volumen ?? 100;
  if (volumen !== antes) anotar({ deshacer: () => cambiarProyecto({ volumen: antes }), rehacer: () => cambiarProyecto({ volumen }) });
  return cambiarProyecto({ volumen });
};

// Ajuste, instrumento o kit de una pista de notas: hay que volver a generar su audio.
export const regenerarPista = async (id: string, cambio: Pick<Pista, 'ajuste' | 'instrumento' | 'kit'>) => {
  const proyecto = $proyecto.get()!;
  if ($ocupado.get()) return;
  const actual = proyecto.pistas.find(p => p.id === id)!;
  if (actual.secuencia) return void (await aplicar({}, [{ ...actual, ...cambio }]));
  detener();
  $ocupado.set(true);
  await intentar(async () => {
    const pista = { ...actual, ...cambio, ...(cambio.ajuste !== undefined && { bpmAjuste: proyecto.bpm ?? undefined }) };
    const { canales, frecuencia } = await generar(pista, pista.bpmAjuste ?? proyecto.bpm);
    if (!(await reemplazarPista(proyecto.id, pista, aWav(canales, frecuencia)))) throw new Error();
    buffers.delete(id);
    const ondas = { ...$ondas.get() };
    delete ondas[id];
    $ondas.set(ondas);
    await refrescar((await obtener(proyecto.id))!);
  }, 'No se pudo generar el audio. La pista quedó como estaba.');
  $ocupado.set(false);
};

// Cambia qué pistas hay o su orden, y vuelve a leer el proyecto.
const enPistas = async (hacer: (idProyecto: string) => Promise<boolean>, fallo = 'Esa pista ya no existe: se actualizó el proyecto.') => {
  let hecho = false;
  await intentar(async () => {
    const { id } = $proyecto.get()!;
    detener();
    hecho = await hacer(id);
    if (!hecho) avisar(fallo);
    await refrescar((await obtener(id))!);
  });
  return hecho;
};

export const duplicarPista = async (id: string) => {
  if ($proyecto.get()!.pistas.length >= PISTAS_MAXIMAS) return avisar(`El proyecto admite ${PISTAS_MAXIMAS} pistas.`);
  const nueva = crypto.randomUUID();
  const copiar = () => enPistas(proyecto => copiarPista(proyecto, id, nueva), 'No se pudo duplicar la pista.');
  if (await copiar()) anotar({ deshacer: () => enPistas(proyecto => quitarPista(proyecto, nueva)), rehacer: copiar });
};

export const moverPista = async (id: string, paso: -1 | 1) => {
  const hacia = (sentido: -1 | 1) => enPistas(proyecto => cambiarOrden(proyecto, id, sentido));
  if (await hacia(paso)) anotar({ deshacer: () => hacia(-paso as -1 | 1), rehacer: () => hacia(paso) });
};

export const borrarPista = async (id: string) => {
  const indice = $proyecto.get()!.pistas.findIndex(p => p.id === id);
  const pista = $proyecto.get()!.pistas[indice];
  if (!pista) return;
  let audio: Blob | undefined;
  await intentar(async () => (audio = await leerAudio(id)));
  const quitar = () => enPistas(proyecto => quitarPista(proyecto, id));
  if (!(await quitar()) || !audio) return;
  anotar({ deshacer: () => enPistas(proyecto => reponerPista(proyecto, pista, audio!, indice), 'No se pudo recuperar la pista.'), rehacer: quitar });
};

export const cargarArchivo = async (archivo: File, desfase = 0) => {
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
    const pista: Pista = { id: crypto.randomUUID(), nombre: archivo.name.slice(0, 40), origen: 'archivo', volumen: 80, silenciada: false, sola: false, desfase };
    await intentar(async () => {
      if (!(await guardarPista(proyecto.id, pista, audio))) throw new Error();
      await refrescar((await obtener(proyecto.id))!);
    });
  }
  $ocupado.set(false);
};

export const exportar = async (formato: 'mp3' | 'wav', entrada = 0, salida = 0) => {
  const buffer = mezclaDe($proyecto.get()!, buffers);
  if (!buffer) return avisar('No hay ninguna pista que suene.');
  $ocupado.set(true);
  await intentar(async () => {
    const canales = fundir(canalesDe(buffer), buffer.sampleRate, entrada, salida);
    const partes = formato === 'mp3' ? await codificarMp3(canales, buffer.sampleRate) : [codificarWav(canales, buffer.sampleRate)];
    descargar(new Blob(partes, { type: formato === 'mp3' ? 'audio/mpeg' : 'audio/wav' }), `${limpiarNombre($proyecto.get()!.nombre, 'ruthebeat')}.${formato}`);
    avisar('Guardado. Búscalo en tus descargas.');
  }, 'No se pudo crear el archivo.');
  $ocupado.set(false);
};

// Un WAV por pista, todos del mismo largo para que calcen al ponerlos juntos en otro programa.
export const exportarPistas = async (entrada = 0, salida = 0) => {
  const proyecto = $proyecto.get()!;
  const suenan = audibles(proyecto.pistas);
  if (!suenan.length) return avisar('No hay ninguna pista que suene.');
  $ocupado.set(true);
  await intentar(async () => {
    for (const [i, pista] of suenan.entries()) {
      const buffer = mezclaDe(proyecto, buffers, true, pista.id)!;
      const canales = fundir(canalesDe(buffer), buffer.sampleRate, entrada, salida);
      const nombre = `${limpiarNombre(proyecto.nombre, 'ruthebeat')}-${i + 1}-${limpiarNombre(pista.nombre, 'pista')}.wav`;
      descargar(new Blob([codificarWav(canales, buffer.sampleRate)], { type: 'audio/wav' }), nombre);
      // Sin pausa, algunos navegadores se quedan solo con la última descarga.
      await new Promise(listo => setTimeout(listo, 400));
    }
    avisar('Guardado. Si el navegador lo pide, permite varias descargas.');
  }, 'No se pudieron crear los archivos.');
  $ocupado.set(false);
};

export const exportarMidi = () => {
  const proyecto = $proyecto.get()!;
  const midi = aMidi(proyecto);
  if (!midi) return avisar('No hay pistas con notas: el audio importado no tiene MIDI.');
  descargar(new Blob([midi], { type: 'audio/midi' }), `${limpiarNombre(proyecto.nombre, 'ruthebeat')}.mid`);
  avisar('Guardado. Búscalo en tus descargas.');
};

// Genera el audio de las pistas escritas en la cuadrícula y lo guarda junto con lo que cambió.
const aplicar = async (cambio: Partial<Pick<Proyecto, 'bpm' | 'swing' | 'compas'>>, pistas: Pista[]) => {
  if ($ocupado.get()) return false;
  const proyecto = $proyecto.get()!;
  const bpm = cambio.bpm ?? proyecto.bpm ?? 120;
  const swing = cambio.swing ?? proyecto.swing ?? 0;
  let hecho = false;
  if (pistas.some(p => duracionDe(p.secuencia!, bpm) > PISTA_MAXIMA)) {
    avisar('Así una pista pasaría de 8 minutos: sube el BPM o quita compases.');
    return false;
  }
  detener();
  $ocupado.set(true);
  await intentar(async () => {
    const generadas = [];
    for (const pista of pistas) {
      const notas = notasDe(pista.secuencia!, pista.origen as 'teclado' | 'bateria', bpm, swing);
      const nueva = { ...pista, notas };
      const { canales, frecuencia } = await generar(nueva, bpm, duracionDe(pista.secuencia!, bpm));
      generadas.push({ pista: nueva, audio: aWav(canales, frecuencia), nueva: !proyecto.pistas.some(p => p.id === pista.id) });
    }
    if (!(await guardarConAudio(proyecto.id, cambio, generadas))) throw new Error();
    const ondas = { ...$ondas.get() };
    for (const { pista } of generadas) {
      buffers.delete(pista.id);
      delete ondas[pista.id];
    }
    $ondas.set(ondas);
    await refrescar((await obtener(proyecto.id))!);
    hecho = true;
  }, 'No se pudo generar el audio. La pista quedó como estaba.');
  $ocupado.set(false);
  return hecho;
};

// Una pista en blanco que todavía no se guarda. null si el proyecto está lleno.
export const borradorDePista = (origen: 'teclado' | 'bateria'): Pista | null => {
  const { pistas } = $proyecto.get()!;
  if (pistas.length >= PISTAS_MAXIMAS) {
    avisar(`El proyecto admite ${PISTAS_MAXIMAS} pistas.`);
    return null;
  }
  const nombre = (n: number) => `pista-${String(n).padStart(2, '0')}`;
  let n = 1;
  while (pistas.some(p => p.nombre === nombre(n))) n++;
  return {
    id: crypto.randomUUID(),
    nombre: nombre(n),
    origen,
    volumen: 80,
    silenciada: false,
    sola: false,
    desfase: 0,
    secuencia: reacomodar(secuenciaVacia(), $proyecto.get()!.compas).secuencia,
    ...(origen === 'bateria' ? { kit: KITS[0]!.id } : { instrumento: INSTRUMENTO_INICIAL }),
  };
};

// Otra pestaña pudo escribir: lo que rehace audio parte de lo guardado.
const releer = async () => {
  await intentar(async () => {
    const actual = await obtener($proyecto.get()!.id);
    if (actual) $proyecto.set(actual);
  });
  return $proyecto.get()!;
};

export const guardarSecuencia = async (pista: Pista) => {
  const { bpm, compas } = await releer();
  const cambio = reacomodar(pista.secuencia!, compas);
  // Solo difiere si el compás cambió en otra pestaña con el editor abierto.
  const distinto = JSON.stringify(cambio.secuencia.compas) !== JSON.stringify(pista.secuencia!.compas);
  if (distinto && cambio.pierde && !(await confirmar('El compás cambió en otra pestaña y algunas notas se perderán o se acortarán.', 'Guardar'))) return false;
  return aplicar({ bpm: bpm ?? 120 }, [distinto ? { ...pista, secuencia: cambio.secuencia } : pista]);
};

export const cambiarSwing = async (swing: number) => {
  const pistas = (await releer()).pistas.filter(p => p.secuencia);
  if (!pistas.length) return cambiarProyecto({ swing });
  await aplicar({ swing }, pistas);
};

export const cambiarBpm = async (bpm: number | null) => {
  // Los compases cambian de lugar.
  fijarSeccion(null);
  if (bpm === $proyecto.get()!.bpm) return;
  const pistas = (await releer()).pistas.filter(p => p.secuencia);
  if (!pistas.length) return cambiarProyecto({ bpm });
  // Las pistas de la cuadrícula no existen sin BPM: se conserva el anterior.
  if (bpm) await aplicar({ bpm }, pistas);
};

export const cambiarCompas = async (mapa: Mapa) => {
  fijarSeccion(null);
  const proyecto = await releer();
  const compas = limpiarMapa(mapa);
  if ($ocupado.get() || JSON.stringify(compas) === JSON.stringify(proyecto.compas)) return;
  const cambios = proyecto.pistas.filter(p => p.secuencia).map(p => ({ pista: p, ...reacomodar(p.secuencia!, compas) }));
  if (!cambios.length) return cambiarProyecto({ compas });
  const pierden = cambios.filter(c => c.pierde).length;
  if (pierden && !(await confirmar(`Algunas notas se perderán, se acortarán o se moverán en ${pierden === 1 ? 'una pista' : `${pierden} pistas`}.`, 'Cambiar'))) return;
  await aplicar({ compas }, cambios.map(c => ({ ...c.pista, secuencia: c.secuencia })));
};
