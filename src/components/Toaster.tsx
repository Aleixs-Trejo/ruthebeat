import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { $toast, cerrarToast } from '../stores/toast';

// popover lo pone en la capa superior: sin eso quedaría detrás de las ventanas modales.
const Toast = ({ texto }: { texto: string }) => {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => caja.current!.showPopover?.(), []);

  return (
    <div
      ref={caja}
      popover="manual"
      aria-hidden="true"
      class="fixed inset-x-0 top-3 bottom-auto mx-auto my-0 w-fit max-w-[92vw] animate-toast rounded-lg border border-black bg-ambar px-4 py-2 text-center text-sm font-bold text-fondo shadow-lg motion-reduce:animate-toast-suave"
      onAnimationEnd={cerrarToast}
    >
      {texto}
    </div>
  );
};

export const Toaster = () => {
  const toast = useStore($toast);

  return (
    <>
      {/* La región viva debe existir antes del mensaje para que el lector de pantalla lo anuncie. */}
      <p aria-live="polite" class="sr-only">{toast?.texto}</p>
      {toast && <Toast key={toast.id} texto={toast.texto} />}
    </>
  );
};
