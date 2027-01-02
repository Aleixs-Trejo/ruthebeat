import { atom } from 'nanostores';

// Lo que se puede deshacer en el Estudio. Vive en memoria: se pierde al recargar.
interface Paso {
  deshacer: () => Promise<unknown>;
  rehacer: () => Promise<unknown>;
}

const MAXIMO = 50;

export const $pasos = atom<{ pasado: Paso[]; futuro: Paso[] }>({ pasado: [], futuro: [] });

let corriendo = false;

export const olvidarPasos = () => $pasos.set({ pasado: [], futuro: [] });

export const anotar = (paso: Paso) => $pasos.set({ pasado: [...$pasos.get().pasado, paso].slice(-MAXIMO), futuro: [] });

const mover = async (de: 'pasado' | 'futuro', a: 'pasado' | 'futuro', accion: keyof Paso) => {
  const paso = $pasos.get()[de].at(-1);
  if (!paso || corriendo) return;
  corriendo = true;
  $pasos.set({ ...$pasos.get(), [de]: $pasos.get()[de].slice(0, -1) });
  try {
    await paso[accion]();
    $pasos.set({ ...$pasos.get(), [a]: [...$pasos.get()[a], paso] });
  } finally {
    corriendo = false;
  }
};

export const deshacerPaso = () => mover('pasado', 'futuro', 'deshacer');

export const rehacerPaso = () => mover('futuro', 'pasado', 'rehacer');
