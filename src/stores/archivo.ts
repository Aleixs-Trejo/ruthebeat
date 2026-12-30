// Guardar un proyecto como archivo .ruthebeat y volver a abrirlo.
import { aWav, canalesDe } from '../audio/proyecto';
import { cargarAudio } from '../audio/pista';
import { generar } from '../audio/render';
import { desempaquetar, empaquetar, type AudioGuardado } from '../lib/archivo';
import { descargar } from '../lib/descarga';
import { limpiarNombre } from '../lib/grabacion';
import { codificarMp3 } from '../lib/mp3';
import type { Proyecto } from '../lib/proyecto';
import { duracionDe } from '../lib/secuencia';
import { importar, leerAudio, listar, obtener } from '../repositories/proyectos';
import { elegir } from './confirmacion';
import { $ocupado, $proyectos, detener, rutaEstudio } from './estudio';
import { avisar } from './toast';

const TAMANO_MAXIMO = 200 * 1024 * 1024;

export const guardarArchivo = async (proyecto: Proyecto) => {
  if ($ocupado.get()) return;
  detener();
  $ocupado.set(true);
  try {
    const audios: AudioGuardado[] = [];
    // Las pistas con notas se vuelven a generar al abrir: su audio no hace falta.
    for (const { id, notas } of proyecto.pistas) {
      if (notas) continue;
      const buffer = await cargarAudio((await leerAudio(id))!);
      const datos = new Uint8Array(await new Blob(await codificarMp3(canalesDe(buffer), buffer.sampleRate)).arrayBuffer());
      audios.push({ id, datos, segundos: buffer.duration });
    }
    descargar(new Blob([empaquetar(proyecto, audios)]), `${limpiarNombre(proyecto.nombre, 'ruthebeat')}.ruthebeat`);
    avisar('Guardado. Búscalo en tus descargas.');
  } catch {
    avisar('No se pudo crear el archivo.');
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

export const abrirArchivo = async (archivo: File) => {
  if ($ocupado.get()) return;
  if (archivo.size > TAMANO_MAXIMO) return avisar('El archivo es demasiado grande (máximo 200 MB).');
  $ocupado.set(true);
  try {
    const leido = desempaquetar(new Uint8Array(await archivo.arrayBuffer()));
    let { proyecto } = leido;
    if (await obtener(proyecto.id)) {
      const reemplazar = await elegir(`Ya tienes «${proyecto.nombre}». ¿Qué hago?`, 'Reemplazar', 'Guardar copia');
      if (reemplazar === null) return $ocupado.set(false);
      if (!reemplazar) proyecto = { ...proyecto, id: crypto.randomUUID(), nombre: `${proyecto.nombre} (copia)`.slice(0, 60) };
    }
    // Identificadores nuevos: así el audio nunca pisa el de otro proyecto.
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
    try {
      await importar({ ...proyecto, pistas, modificado: Date.now() }, audios);
    } catch {
      $ocupado.set(false);
      return avisar('No se pudo guardar en este dispositivo. Puede que no haya espacio.');
    }
    $proyectos.set(await listar());
    location.assign(rutaEstudio(proyecto.id));
  } catch {
    avisar('No se pudo abrir: el archivo está dañado o no es de Are U Beat?.');
  }
  $ocupado.set(false);
};
