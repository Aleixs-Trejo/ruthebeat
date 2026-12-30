import { atom } from 'nanostores';
import { aWav, cargarPistas, canalesDe, mezclaDe } from '../audio/proyecto';
import { picos } from '../lib/grabacion';
import { alinear, recortarEnSitio, type Pista, type Proyecto } from '../lib/proyecto';
import { guardarPista, obtener } from '../repositories/proyectos';
import type { Audio } from '../audio/grabadora';
import { generar } from '../audio/render';
import { notasEnTramo } from '../lib/notas';
import { $kit } from './bateria';
import { $efectos, $instrumento } from './teclado';
import { rutaEstudio } from './estudio';
import { $bpm, $compas, $metronomo, $pista, $posicion, $tramo } from './pista';
import { avisar } from './toast';

// El proyecto para el que se está grabando; null fuera del Estudio.
export const $sesion = atom<Proyecto | null>(null);

export const abrirSesion = async (id: string) => {
  try {
    const proyecto = await obtener(id);
    if (!proyecto) return location.replace(rutaEstudio());
    $sesion.set(proyecto);
    const buffer = mezclaDe(proyecto, await cargarPistas(proyecto));
    if (buffer) {
      $tramo.set({ inicio: 0, fin: buffer.duration });
      $posicion.set(0);
      $pista.set({ nombre: proyecto.nombre, buffer, onda: picos(canalesDe(buffer), 160) });
    }
    $bpm.set(proyecto.bpm);
    $compas.set(proyecto.compas);
    $metronomo.set(!!proyecto.bpm);
  } catch {
    avisar('No se pudieron cargar las pistas del proyecto.');
  }
};

export const volverAlProyecto = () => location.assign(rutaEstudio($sesion.get()!.id));

// Devuelve false si no se pudo guardar: la toma sigue en pantalla para descargarla.
export const anadirToma = async (toma: Audio, sincronia: number, desde: number, hasta: number, origen: 'teclado' | 'bateria') => {
  const proyecto = $sesion.get()!;
  const { frecuencia } = toma;
  // La captura empieza antes del primer tiempo y lo tocado llega tarde: ambas cosas se descuentan.
  const adelanto = toma.cero + Math.round((sincronia / 1000) * frecuencia);
  const enProyecto = (segundos: number) => segundos - adelanto / frecuencia;
  const notas = notasEnTramo(
    (toma.notas ?? []).map(n => ({ ...n, inicio: n.inicio - sincronia / 1000 })),
    Math.max(0, enProyecto(desde)),
    enProyecto(hasta),
  );
  if (!notas.length) {
    avisar('No hay ninguna nota dentro del recorte.');
    return false;
  }
  try {
    const actual = await obtener(proyecto.id);
    const numero = (actual?.pistas.filter(p => p.origen === origen).length ?? 0) + 1;
    const pista: Pista = {
      id: crypto.randomUUID(),
      nombre: `${origen === 'bateria' ? 'Batería' : 'Teclado'} ${numero}`,
      origen,
      volumen: 80,
      silenciada: false,
      sola: false,
      desfase: 0,
      notas,
      ajuste: 0,
      efectos: $efectos.get(),
      ...(origen === 'bateria' ? { kit: $kit.get() } : { instrumento: $instrumento.get() }),
    };
    let audio: Blob;
    try {
      const generado = await generar(pista, proyecto.bpm);
      audio = aWav(generado.canales, generado.frecuencia);
    } catch {
      // Se conserva lo grabado, sin notas que editar.
      delete pista.notas;
      const desdeMuestra = Math.max(0, Math.floor(enProyecto(desde) * frecuencia));
      audio = aWav(recortarEnSitio(alinear(toma.canales, adelanto), desdeMuestra, Math.floor(enProyecto(hasta) * frecuencia)), frecuencia);
      avisar('No se pudieron guardar las notas; la pista queda como audio.');
    }
    if (await guardarPista(proyecto.id, pista, audio)) return true;
    avisar('El proyecto ya no existe o está lleno. Descarga la toma para no perderla.');
  } catch {
    avisar('No hay espacio para guardar. Descarga la toma para no perderla.');
  }
  return false;
};
