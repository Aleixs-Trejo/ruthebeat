import { useStore } from '@nanostores/preact';
import { reloj } from '../lib/grabacion';
import { $grabando, $segundos, detenerGrabacion, iniciarGrabacion } from '../stores/grabacion';

export const BotonGrabar = () => {
  const grabando = useStore($grabando);
  const segundos = useStore($segundos);

  return (
    <button
      type="button"
      class={`flex h-10 min-w-10 tabular-nums shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md border border-black px-2 text-sm font-bold ${grabando ? 'bg-rojo text-white' : 'bg-tecla-clara text-fondo'}`}
      aria-label={grabando ? 'Detener grabación' : 'Grabar'}
      title={grabando ? 'Detener grabación' : 'Grabar'}
      onClick={e => {
        (grabando ? detenerGrabacion : iniciarGrabacion)();
        // Sin foco, la barra espaciadora sigue siendo el sustain.
        e.currentTarget.blur();
      }}
    >
      <span aria-hidden="true" class={`size-3.5 ${grabando ? 'rounded-sm bg-white' : 'rounded-full bg-rojo'}`} />
      {grabando && <span class="tabular-nums">{reloj(segundos)}</span>}
    </button>
  );
};
