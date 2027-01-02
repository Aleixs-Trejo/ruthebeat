import { atom } from 'nanostores';
import { cargarMuestras, fijarKit, tocar } from '../audio/bateria';
import { asignarTecla, KITS, leerKit, leerTeclas, leerVista, TECLAS_INICIALES, type IdPieza, type Pieza, type Teclas, type Vista } from '../lib/bateria';
import { avisar } from './toast';
import { anotarGolpe } from './registro';

const CLAVE_KIT = 'ruthebeat:bateria:kit';
const CLAVE_VISTA = 'ruthebeat:bateria:vista';
const CLAVE_TECLAS = 'ruthebeat:bateria:teclas';

export const $kit = atom(KITS[0]!.id);
export const $vista = atom<Vista>('bateria');
export const $cargandoKit = atom(true);
export const $teclas = atom<Teclas>(TECLAS_INICIALES);
// Cada golpe se anuncia para que la pieza se ilumine.
export const $golpe = atom<{ id: Pieza['id']; n: number } | null>(null);

const leer = (clave: string) => {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
};

const guardar = (clave: string, valor: string) => {
  try {
    localStorage.setItem(clave, valor);
  } catch {}
};

export const cambiarKit = (valor: string) => {
  const id = leerKit(valor);
  $kit.set(id);
  fijarKit(KITS.find(k => k.id === id)!);
  guardar(CLAVE_KIT, id);
};

const fijarTeclas = (teclas: Teclas) => {
  $teclas.set(teclas);
  guardar(CLAVE_TECLAS, JSON.stringify(teclas));
};

export const reasignar = (id: IdPieza, codigo: string) => fijarTeclas(asignarTecla($teclas.get(), id, codigo));
export const restablecerTeclas = () => fijarTeclas(TECLAS_INICIALES);

export const alternarVista = () => {
  $vista.set($vista.get() === 'pads' ? 'bateria' : 'pads');
  guardar(CLAVE_VISTA, $vista.get());
};

let golpes = 0;
export const golpear = (pieza: Pieza) => {
  tocar(pieza, 1);
  anotarGolpe(pieza.id, 1);
  $golpe.set({ id: pieza.id, n: ++golpes });
};

export const cargarBateria = async () => {
  const guardada = leer(CLAVE_VISTA);
  // Sin elección propia, en vertical los pads se ven más grandes que el dibujo.
  $vista.set(guardada === null && matchMedia('(orientation: portrait)').matches ? 'pads' : leerVista(guardada));
  $teclas.set(leerTeclas(leer(CLAVE_TECLAS)));
  cambiarKit(leer(CLAVE_KIT) ?? '');
  try {
    await cargarMuestras();
  } catch {
    avisar('No se cargaron los sonidos grabados. Sonará la versión electrónica.');
  }
  $cargandoKit.set(false);
};
