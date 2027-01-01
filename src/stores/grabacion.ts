import { atom } from 'nanostores';
import { detenerCaptura, prepararCaptura, type Audio } from '../audio/grabadora';
import { activarAudio } from '../audio/motor';
import { ahora, clic } from '../audio/pista';
import { cuentaDe } from '../lib/compas';
import { RECORTE_MINIMO } from '../lib/grabacion';
import { $bpm, $compas, $pista, apagarMetronomoSuelto, arrancar, detenerPista, silenciar } from './pista';
import { pisarSustain, soltarTodo } from './teclado';
import { avisar } from './toast';
import { empezarRegistro, terminarRegistro } from './registro';

export const $grabando = atom(false);
export const $segundos = atom(0);
// Número de la cuenta regresiva; null cuando no hay cuenta.
export const $cuenta = atom<number | null>(null);
// La grabación pendiente de guardar o descartar.
export const $toma = atom<Audio | null>(null);

let pendientes: (() => void)[] = [];
let intento = 0;

const cancelarPendientes = () => {
  intento++;
  pendientes.forEach(cancelar => cancelar());
  pendientes = [];
  $cuenta.set(null);
};

const luego = (segundos: number, hacer: () => void) => {
  const reloj = setTimeout(hacer, segundos * 1000);
  pendientes.push(() => clearTimeout(reloj));
};

export const detenerGrabacion = () => {
  const contando = $cuenta.get() !== null;
  cancelarPendientes();
  const audio = detenerCaptura();
  // Antes de soltar todo: las notas que siguen sonando terminan aquí.
  const notas = terminarRegistro();
  $grabando.set(false);
  if (!audio || contando) return detenerPista();
  if (audio.canales[0]!.length < RECORTE_MINIMO * audio.frecuencia) {
    detenerPista();
    return avisar('La grabación fue demasiado corta.');
  }
  apagarMetronomoSuelto();
  pisarSustain(false);
  soltarTodo();
  $toma.set({ ...audio, notas });
};

export const iniciarGrabacion = async () => {
  silenciar();
  cancelarPendientes();
  const propio = intento;
  const { entradas, duracion } = cuentaDe($compas.get(), $bpm.get());
  $segundos.set(0);
  $grabando.set(true);
  $cuenta.set(entradas.length);
  try {
    const [{ grabar, marcar }] = await Promise.all([prepararCaptura(!!$pista.get(), segundos => $segundos.set(segundos), detenerGrabacion), activarAudio()]);
    // Se canceló mientras se preparaba.
    if (propio !== intento) return void detenerCaptura();

    const comienzo = ahora() + 0.2;
    const fin = comienzo + duracion;
    entradas.forEach((en, i) => {
      pendientes.push(clic(comienzo + en, i === 0));
      luego(0.2 + en, () => $cuenta.set(entradas.length - i));
    });
    marcar(fin);
    empezarRegistro(fin);
    arrancar(fin);
    pendientes.push(silenciar);
    // Se empieza a guardar un poco antes para no perder el primer tiempo.
    luego(fin - ahora() - 0.15, grabar);
    luego(fin - ahora(), () => $cuenta.set(null));
  } catch {
    cancelarPendientes();
    detenerCaptura();
    $grabando.set(false);
    avisar('No se pudo iniciar la grabación en este navegador.');
  }
};

export const descartarToma = () => $toma.set(null);
