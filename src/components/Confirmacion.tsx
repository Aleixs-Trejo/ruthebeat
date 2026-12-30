import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { $confirmacion } from '../stores/confirmacion';
import { BOTON } from './estilos';

export const Confirmacion = () => {
  const pedido = useStore($confirmacion);
  const ventana = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (pedido && !ventana.current!.open) ventana.current!.showModal();
    if (!pedido) ventana.current!.close();
  }, [pedido]);

  return (
    <dialog
      ref={ventana}
      aria-label="Confirmar"
      class="m-auto w-[92vw] max-w-sm rounded-xl border border-black bg-panel p-4 text-white backdrop:bg-black/60"
      onCancel={e => {
        e.preventDefault();
        pedido?.responder(null);
      }}
    >
      <p class="mb-4 text-center font-bold">{pedido?.mensaje}</p>
      <div class="flex flex-wrap justify-center gap-2">
        {/* El foco empieza en la salida segura. */}
        <button type="button" autofocus class={`${BOTON} bg-tecla-clara text-fondo`} onClick={() => pedido?.responder(null)}>Cancelar</button>
        {pedido?.alternativa && (
          <button type="button" class={`${BOTON} bg-turquesa text-fondo`} onClick={() => pedido.responder(false)}>{pedido.alternativa}</button>
        )}
        <button type="button" class={`${BOTON} bg-rosa text-fondo`} onClick={() => pedido?.responder(true)}>{pedido?.accion}</button>
      </div>
    </dialog>
  );
};
