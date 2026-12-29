import { atom } from 'nanostores';

export const $toast = atom<{ id: number; texto: string } | null>(null);

let ultimo = 0;
export const avisar = (texto: string) => $toast.set({ id: ++ultimo, texto });
export const cerrarToast = () => $toast.set(null);
