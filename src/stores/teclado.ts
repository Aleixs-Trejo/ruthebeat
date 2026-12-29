import { atom } from 'nanostores';
import { fijarVolumen, tocar } from '../audio/motor';
import { limitarOctava, OCTAVA_INICIAL } from '../lib/teclado';
import { CLAVE_VOLUMEN, leerVolumen, limitarVolumen, VOLUMEN_INICIAL } from '../lib/volumen';

export const $octava = atom(OCTAVA_INICIAL);
export const $volumen = atom(VOLUMEN_INICIAL);

export const cambiarOctava = (octava: number) => $octava.set(limitarOctava(octava));

const aplicarVolumen = (valor: number) => {
  $volumen.set(valor);
  fijarVolumen(valor);
};

// El almacenamiento puede estar bloqueado (modo privado, permisos).
export const cargarVolumen = () => {
  try {
    aplicarVolumen(leerVolumen(localStorage.getItem(CLAVE_VOLUMEN)));
  } catch {
    aplicarVolumen(VOLUMEN_INICIAL);
  }
};

export const cambiarVolumen = (valor: number) => {
  const limitado = limitarVolumen(valor);
  aplicarVolumen(limitado);
  try {
    localStorage.setItem(CLAVE_VOLUMEN, String(limitado));
  } catch {}
};

export const tocarNota = (nota: string) => tocar(`${nota}${$octava.get()}`);
