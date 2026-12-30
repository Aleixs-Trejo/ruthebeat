import { atom } from 'nanostores';

interface Pedido {
  mensaje: string;
  accion: string;
  // Segunda salida además de la acción y de cancelar.
  alternativa?: string;
  responder: (respuesta: boolean | null) => void;
}

export const $confirmacion = atom<Pedido | null>(null);

// true: la acción; false: la alternativa; null: cancelar.
export const elegir = (mensaje: string, accion: string, alternativa?: string) =>
  new Promise<boolean | null>(resolver => {
    $confirmacion.get()?.responder(null);
    $confirmacion.set({
      mensaje,
      accion,
      alternativa,
      responder: respuesta => {
        $confirmacion.set(null);
        resolver(respuesta);
      },
    });
  });

// Reemplaza a confirm(): se resuelve cuando se elige en la ventana.
export const confirmar = async (mensaje: string, accion: string) => (await elegir(mensaje, accion)) === true;
