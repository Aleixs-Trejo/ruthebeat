import { atom } from 'nanostores';
import { aWav, cargarPistas, canalesDe, mezclaDe } from '../audio/proyecto';
import { picos } from '../lib/grabacion';
import { alinear, recortarEnSitio, type Pista, type Proyecto } from '../lib/proyecto';
import { guardarPista, obtener } from '../repositories/proyectos';
import { rutaEstudio } from './estudio';
import { $bpm, $metronomo, $pista, $posicion, $tramo } from './pista';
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
    $metronomo.set(!!proyecto.bpm);
  } catch {
    avisar('No se pudieron cargar las pistas del proyecto.');
  }
};

export const volverAlProyecto = () => location.assign(rutaEstudio($sesion.get()!.id));

// Devuelve false si no se pudo guardar: la toma sigue en pantalla para descargarla.
export const anadirToma = async (voz: Float32Array[], frecuencia: number, adelanto: number, desde: number, hasta: number, origen: Pista['origen']) => {
  const proyecto = $sesion.get()!;
  try {
    const canales = recortarEnSitio(alinear(voz, adelanto), Math.floor(desde * frecuencia), Math.floor(hasta * frecuencia));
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
    };
    if (await guardarPista(proyecto.id, pista, aWav(canales, frecuencia))) return true;
    avisar('El proyecto ya no existe o está lleno. Descarga la toma para no perderla.');
  } catch {
    avisar('No hay espacio para guardar. Descarga la toma para no perderla.');
  }
  return false;
};
