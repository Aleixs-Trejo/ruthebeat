import { atom } from 'nanostores';
import { detenerCaptura, iniciarCaptura, type Audio } from '../audio/grabadora';
import { RECORTE_MINIMO } from '../lib/grabacion';
import { pisarSustain, soltarTodo } from './teclado';
import { avisar } from './toast';

export const $grabando = atom(false);
export const $segundos = atom(0);
// La grabación pendiente de guardar o descartar.
export const $toma = atom<Audio | null>(null);

export const detenerGrabacion = () => {
  const audio = detenerCaptura();
  $grabando.set(false);
  if (!audio) return;
  if (audio.canales[0]!.length < RECORTE_MINIMO * audio.frecuencia) return avisar('La grabación fue demasiado corta.');
  pisarSustain(false);
  soltarTodo();
  $toma.set(audio);
};

export const iniciarGrabacion = async () => {
  $segundos.set(0);
  $grabando.set(true);
  try {
    await iniciarCaptura(segundos => $segundos.set(segundos), detenerGrabacion);
  } catch {
    $grabando.set(false);
    avisar('No se pudo iniciar la grabación en este navegador.');
  }
};

export const descartarToma = () => $toma.set(null);
