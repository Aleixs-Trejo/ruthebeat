import { atom } from 'nanostores';
import { activarAudio } from '../audio/motor';
import { ahora, cargarAudio, fijarVolumenPista, iniciarMetronomo, sonarPista } from '../audio/pista';
import type { Mapa } from '../lib/compas';
import { moverFin, moverInicio, picos } from '../lib/grabacion';
import { limitarBpm, PISTA_MAXIMA, posicionEnPista, primerSonido, primerTiempo, SINCRONIA_MAXIMA, type Tramo } from '../lib/pista';
import { avisar } from './toast';

const CLAVE_SINCRONIA = 'ruthebeat:sincronia';
const TAMANO_MAXIMO = 200 * 1024 * 1024;

export const $pista = atom<{ nombre: string; buffer: AudioBuffer; onda: number[] } | null>(null);
export const $cargandoPista = atom(false);
export const $detectando = atom(false);
export const $bpm = atom<number | null>(null);
// El del proyecto, al grabar para el Estudio.
export const $compas = atom<Mapa | undefined>(undefined);
export const $repetir = atom(false);
// Recorte de la canción; su inicio es el primer tiempo.
export const $tramo = atom<Tramo>({ inicio: 0, fin: 0 });
export const $posicion = atom(0);
export const $volumenPista = atom(80);
export const $sincronia = atom(0);
export const $sonando = atom(false);
export const $metronomo = atom(false);

let detenerBase: (() => void) | undefined;
let detenerClics: (() => void) | undefined;
let ancla = 0;
let desde = 0;

export const posicionActual = () => posicionEnPista(ahora() - ancla, desde, $tramo.get(), $repetir.get());

const metronomo = () => {
  detenerClics?.();
  detenerClics = undefined;
  const bpm = $bpm.get();
  // Con pista cargada el metrónomo la acompaña; sin pista marca solo.
  if (!$metronomo.get() || !bpm || ($pista.get() && !$sonando.get())) return;
  const enPista = $sonando.get() && $pista.get();
  if (!$sonando.get()) ancla = ahora() + 0.1;
  detenerClics = iniciarMetronomo(
    {
      posicion: enPista ? desde : 0,
      primero: enPista ? $tramo.get().inicio : 0,
      tiempo: 60 / bpm,
      compas: $compas.get(),
      tramo: enPista && $repetir.get() ? $tramo.get() : undefined,
    },
    ancla,
  );
};

export const silenciar = () => {
  if ($sonando.get() && $pista.get()) $posicion.set(posicionActual());
  detenerBase?.();
  detenerClics?.();
  detenerBase = detenerClics = undefined;
  $sonando.set(false);
};

// Arranca la pista y el metrónomo en el instante indicado del reloj de audio.
export const arrancar = (cuando: number, posicion = $tramo.get().inicio) => {
  silenciar();
  ancla = cuando;
  desde = posicion;
  const pista = $pista.get();
  if (pista) {
    fijarVolumenPista($volumenPista.get());
    detenerBase = sonarPista(pista.buffer, desde, $tramo.get(), $repetir.get(), cuando, () => {
      detenerBase = undefined;
      $sonando.set(false);
      $posicion.set($tramo.get().inicio);
      metronomo();
    });
  }
  $sonando.set(true);
  metronomo();
};

export const reproducir = async () => {
  await activarAudio();
  const { inicio, fin } = $tramo.get();
  const posicion = $posicion.get();
  // Se retoma donde quedó; al final del recorte se vuelve al principio.
  arrancar(ahora() + 0.1, posicion >= inicio && posicion < fin - 0.05 ? posicion : inicio);
};

export const buscar = (segundos: number) => {
  const seguia = $sonando.get();
  detenerPista();
  const { inicio, fin } = $tramo.get();
  $posicion.set(Math.min(fin, Math.max(inicio, segundos)));
  if (seguia && segundos < fin) reproducir();
};

export const detenerPista = () => {
  silenciar();
  metronomo();
};

// Sin pista, el metrónomo seguiría sonando sobre la ventana de guardado.
export const apagarMetronomoSuelto = () => {
  if (!$pista.get()) $metronomo.set(false);
  silenciar();
};

export const alternarMetronomo = async () => {
  await activarAudio();
  $metronomo.set(!$metronomo.get());
  metronomo();
};

export const cambiarBpm = (bpm: number | null) => {
  if (bpm === $bpm.get()) return;
  if ($sonando.get()) silenciar();
  // Al poner el BPM de una canción, el metrónomo queda listo para acompañarla.
  if ($bpm.get() === null && $pista.get()) $metronomo.set(true);
  $bpm.set(bpm);
  if (!bpm) $metronomo.set(false);
  metronomo();
};

export const cambiarRepetir = (repetir: boolean) => {
  detenerPista();
  $repetir.set(repetir);
};

export const moverTramo = (borde: keyof Tramo, segundos: number) => {
  detenerPista();
  const { inicio, fin } = $tramo.get();
  $tramo.set(
    borde === 'inicio'
      ? { inicio: moverInicio(segundos, fin), fin }
      : { inicio, fin: moverFin(segundos, inicio, $pista.get()!.buffer.duration) },
  );
};

export const cambiarVolumenPista = (volumen: number) => {
  $volumenPista.set(volumen);
  fijarVolumenPista(volumen);
};

export const cargarSincronia = () => {
  const guardada = Number(localStorage.getItem(CLAVE_SINCRONIA));
  if (guardada > 0) $sincronia.set(Math.min(SINCRONIA_MAXIMA, guardada));
};

export const cambiarSincronia = (ms: number) => {
  $sincronia.set(ms);
  localStorage.setItem(CLAVE_SINCRONIA, String(ms));
};

export const quitarPista = () => {
  silenciar();
  $pista.set(null);
  metronomo();
};

export const cargarPista = async (archivo: File) => {
  if (archivo.size > TAMANO_MAXIMO) return avisar('El archivo es demasiado grande (máximo 200 MB).');
  silenciar();
  $cargandoPista.set(true);
  try {
    const buffer = await cargarAudio(archivo);
    if (buffer.duration > PISTA_MAXIMA) return avisar('La pista puede durar como máximo 8 minutos.');
    if (buffer.duration < 1) return avisar('La pista es demasiado corta.');
    const canales = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
    const primero = Math.min(primerSonido(canales, buffer.sampleRate), buffer.duration - 0.5);
    $tramo.set({ inicio: primero, fin: buffer.duration });
    $posicion.set(primero);
    $repetir.set(false);
    // El BPM de la canción anterior no sirve para esta.
    cambiarBpm(null);
    $compas.set(undefined);
    $pista.set({ nombre: archivo.name, buffer, onda: picos(canales, 160) });
    void detectarBpm(true);
  } catch {
    avisar('No se pudo leer el audio de ese archivo.');
  } finally {
    $cargandoPista.set(false);
  }
};

// ubicar mueve el inicio al primer golpe detectado; al volver a detectar se respeta el recorte.
export const detectarBpm = async (ubicar = false) => {
  const pista = $pista.get();
  if (!pista || $detectando.get()) return;
  const { inicio, fin } = $tramo.get();
  const escrito = $bpm.get();
  $detectando.set(true);
  try {
    // Se carga solo al usarse.
    const { guess } = await import('web-audio-beat-detector');
    const { tempo, bpm, offset } = (await guess(pista.buffer, inicio, fin - inicio)) as { bpm: number; offset: number; tempo?: number };
    // Mientras se analizaba se cambió la canción o se escribió el BPM a mano.
    if ($pista.get() !== pista || $bpm.get() !== escrito) return;
    const detectado = limitarBpm(tempo ?? bpm)!;
    cambiarBpm(detectado);
    if (ubicar) {
      const primero = primerTiempo(inicio + offset, 60 / detectado, inicio);
      if (primero < fin - 0.5) {
        moverTramo('inicio', primero);
        $posicion.set(primero);
      }
    }
    avisar(`BPM detectado: ${detectado}. Compruébalo con el metrónomo.`);
  } catch {
    if ($pista.get() === pista) avisar('No se pudo detectar el BPM. Escríbelo o márcalo.');
  } finally {
    $detectando.set(false);
  }
};
