import { crearVigilia } from '../lib/vigilia';

// Solo existe en https y localhost.
const vigilia = crearVigilia(async () => navigator.wakeLock.request('screen'));

if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void vigilia.renovar());

// Mantiene la pantalla encendida; devuelve cómo soltarla.
export const retenerPantalla = vigilia.retener;
