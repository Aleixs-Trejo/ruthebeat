// Guardar un proyecto como archivo .ruthebeat y volver a abrirlo.
import { aWav, canalesDe } from '../audio/proyecto';
import { cargarAudio } from '../audio/pista';
import { generar } from '../audio/render';
import { proyectoDeEjemplo } from '../lib/ejemplo';
import { desempaquetar, empaquetar, type AudioGuardado } from '../lib/archivo';
import { descargar } from '../lib/descarga';
import { limpiarNombre } from '../lib/grabacion';
import { codificarMp3 } from '../lib/mp3';
import type { Proyecto } from '../lib/proyecto';
import { esRespaldo, faltaRespaldo, juntar, separar } from '../lib/respaldo';
import { duracionDe } from '../lib/secuencia';
import { importar, leerAudio, listar, obtener } from '../repositories/proyectos';
import { elegir } from './confirmacion';
import { $ocupado, $proyectos, detener, rutaEstudio } from './estudio';
import { avisar } from './toast';

// De un solo proyecto; un respaldo junta varios y no se limita.
const TAMANO_MAXIMO = 200 * 1024 * 1024;

const archivar = async (proyecto: Proyecto) => {
  const audios: AudioGuardado[] = [];
  // Las pistas con notas se vuelven a generar al abrir: su audio no hace falta.
  for (const { id, notas } of proyecto.pistas) {
    if (notas) continue;
    const buffer = await cargarAudio((await leerAudio(id))!);
    const datos = new Uint8Array(await new Blob(await codificarMp3(canalesDe(buffer), buffer.sampleRate)).arrayBuffer());
    audios.push({ id, datos, segundos: buffer.duration });
  }
  return empaquetar(proyecto, audios);
};

export const guardarArchivo = async (proyecto: Proyecto) => {
  if ($ocupado.get()) return;
  detener();
  $ocupado.set(true);
  try {
    descargar(new Blob([await archivar(proyecto)]), `${limpiarNombre(proyecto.nombre, 'ruthebeat')}.ruthebeat`);
    avisar('Guardado. Búscalo en tus descargas.');
  } catch {
    avisar('No se pudo crear el archivo.');
  }
  $ocupado.set(false);
};

const CLAVE_HECHO = 'respaldo-hecho';
const CLAVE_VISTO = 'respaldo-visto';

// Sin almacenamiento local (modo privado estricto) simplemente no se avisa.
export const pendienteDeRespaldo = (proyectos: Proyecto[]) => {
  try {
    const visto = Number(localStorage.getItem(CLAVE_VISTO)) || Date.now();
    localStorage.setItem(CLAVE_VISTO, String(visto));
    return faltaRespaldo(proyectos, Number(localStorage.getItem(CLAVE_HECHO)) || null, visto, Date.now());
  } catch {
    return false;
  }
};

export const respaldar = async () => {
  if ($ocupado.get()) return;
  $ocupado.set(true);
  try {
    const desde = Date.now();
    const archivos = [];
    for (const proyecto of await listar()) archivos.push(await archivar(proyecto));
    const hoy = new Date(desde).toLocaleDateString('en-CA');
    descargar(new Blob(juntar(archivos)), `are-u-beat-respaldo-${hoy}.ruthebeat`);
    try {
      localStorage.setItem(CLAVE_HECHO, String(desde));
    } catch {}
    $proyectos.set(await listar());
    avisar('Respaldo guardado. Búscalo en tus descargas.');
  } catch {
    avisar('No se pudo crear el respaldo.');
  }
  $ocupado.set(false);
};

// El codificador y el decodificador de MP3 anteponen este silencio, en muestras.
const RETARDO_MP3 = 1105;

const recuperar = async ({ datos, segundos }: AudioGuardado) => {
  const buffer = await cargarAudio(new Blob([datos]));
  const largo = Math.round(segundos * buffer.sampleRate);
  const desde = Math.max(0, Math.min(RETARDO_MP3, buffer.length - largo));
  return aWav(
    canalesDe(buffer).map(c => c.slice(desde, desde + largo)),
    buffer.sampleRate,
  );
};

type Leido = ReturnType<typeof desempaquetar>;

// Identificadores nuevos: así el audio nunca pisa el de otro proyecto.
const restaurar = async (leido: Leido, proyecto: Proyecto) => {
  const pistas = [];
  const audios = [];
  for (const pista of proyecto.pistas) {
    const id = crypto.randomUUID();
    let audio: Blob;
    if (pista.notas) {
      const largo = pista.secuencia ? duracionDe(pista.secuencia, proyecto.bpm ?? 120) : 0;
      const { canales, frecuencia } = await generar(pista, pista.bpmAjuste ?? proyecto.bpm, largo);
      audio = aWav(canales, frecuencia);
    } else audio = await recuperar(leido.audios.find(a => a.id === pista.id)!);
    pistas.push({ ...pista, id });
    audios.push({ id, audio });
  }
  await importar({ ...proyecto, pistas }, audios);
};

export const crearEjemplo = async () => {
  if ($ocupado.get()) return;
  $ocupado.set(true);
  const proyecto = proyectoDeEjemplo();
  try {
    await restaurar({ proyecto, audios: [] }, proyecto);
    location.assign(rutaEstudio(proyecto.id));
  } catch {
    avisar('No se pudo crear el ejemplo.');
    $ocupado.set(false);
  }
};

// null: no hay que traerlo.
const destino = async (proyecto: Proyecto) => {
  const actual = await obtener(proyecto.id);
  if (!actual) return proyecto;
  const reemplazar = await elegir(`Ya tienes «${proyecto.nombre}». ¿Qué hago?`, 'Reemplazar', 'Guardar copia');
  if (reemplazar === null) return null;
  return reemplazar ? proyecto : { ...proyecto, id: crypto.randomUUID(), nombre: `${proyecto.nombre} (copia)`.slice(0, 60) };
};

const abrirRespaldo = async (bytes: Uint8Array) => {
  // Se leen todos antes de escribir: un respaldo dañado no deja nada a medias.
  const leidos = separar(bytes).map(desempaquetar);
  let traidos = 0;
  for (const leido of leidos) {
    // El que no cambió desde el respaldo ya está.
    if ((await obtener(leido.proyecto.id))?.modificado === leido.proyecto.modificado) continue;
    const proyecto = await destino(leido.proyecto);
    if (!proyecto) continue;
    try {
      await restaurar(leido, proyecto);
    } catch {
      return `Proyectos restaurados: ${traidos} de ${leidos.length}. Puede que no haya espacio.`;
    }
    traidos++;
    $proyectos.set(await listar());
  }
  return traidos ? `Proyectos restaurados: ${traidos}.` : 'No había nada que restaurar.';
};

export const abrirArchivo = async (archivo: File) => {
  if ($ocupado.get()) return;
  $ocupado.set(true);
  try {
    const bytes = new Uint8Array(await archivo.arrayBuffer());
    if (esRespaldo(bytes)) {
      avisar(await abrirRespaldo(bytes));
    } else if (archivo.size > TAMANO_MAXIMO) {
      avisar('El archivo es demasiado grande (máximo 200 MB).');
    } else {
      const leido = desempaquetar(bytes);
      const proyecto = await destino(leido.proyecto);
      if (proyecto) {
        try {
          await restaurar(leido, { ...proyecto, modificado: Date.now() });
          $proyectos.set(await listar());
          location.assign(rutaEstudio(proyecto.id));
        } catch {
          avisar('No se pudo guardar en este dispositivo. Puede que no haya espacio.');
        }
      }
    }
  } catch {
    avisar('No se pudo abrir: el archivo está dañado o no es de Are U Beat?.');
  }
  $ocupado.set(false);
};
