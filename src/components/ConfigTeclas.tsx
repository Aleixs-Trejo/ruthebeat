import { useStore } from '@nanostores/preact';
import { RotateCcw, Settings, X } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import { etiquetaTecla, PIEZAS, teclaValida, type IdPieza } from '../lib/bateria';
import { $teclas, reasignar, restablecerTeclas } from '../stores/bateria';
import { BOTON, BOTON_ICONO, VENTANA } from './estilos';

export const ConfigTeclas = () => {
  const teclas = useStore($teclas);
  const ventana = useRef<HTMLDialogElement>(null);
  const [esperando, setEsperando] = useState<IdPieza | null>(null);

  return (
    <>
      <button type="button" class={`${BOTON_ICONO} bg-tecla-clara text-fondo`} aria-label="Configurar teclas" title="Configurar teclas" aria-haspopup="dialog" onClick={() => ventana.current!.showModal()}>
        <Settings aria-hidden="true" size={20} />
      </button>
      <dialog
        ref={ventana}
        aria-label="Configurar teclas"
        class={VENTANA}
        onClose={() => setEsperando(null)}
        onClick={e => e.target === e.currentTarget && e.currentTarget.close()}
        onKeyDown={e => {
          if (!esperando) return;
          // Tab cancela y sigue moviendo el foco; Escape cancela sin cerrar.
          if (e.code === 'Tab') return setEsperando(null);
          e.preventDefault();
          if (e.code === 'Escape') return setEsperando(null);
          if (!teclaValida(e.code)) return;
          reasignar(esperando, e.code);
          setEsperando(null);
        }}
      >
        <div class="mb-2 flex items-center justify-between">
          <h2 class="flex items-center gap-2 font-bold">
            <Settings aria-hidden="true" size={18} />
            Teclas
          </h2>
          <button type="button" class={`${BOTON_ICONO} bg-tecla-clara text-fondo`} aria-label="Cerrar" title="Cerrar" onClick={() => ventana.current!.close()}>
            <X aria-hidden="true" size={20} />
          </button>
        </div>
        <p aria-live="polite" class="mb-2 text-sm text-white/70">
          {esperando ? 'Presiona la nueva tecla. Escape cancela.' : 'Elige una pieza para cambiar su tecla.'}
        </p>
        <ul class="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {PIEZAS.map(({ id, nombre }) => (
            <li key={id}>
              <button type="button" class={`${BOTON} w-full justify-between! ${esperando === id ? 'bg-ambar text-fondo' : 'bg-fondo'}`} aria-pressed={esperando === id} onClick={() => setEsperando(id)}>
                <span class="truncate">{nombre}</span>
                <kbd class="rounded-sm border border-black bg-tecla-clara px-1.5 font-sans text-xs text-fondo">{esperando === id ? '…' : etiquetaTecla(teclas[id])}</kbd>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          class={`${BOTON} mt-3 w-full bg-rosa text-fondo`}
          onClick={() => {
            restablecerTeclas();
            setEsperando(null);
          }}
        >
          <RotateCcw aria-hidden="true" size={16} />
          Restablecer
        </button>
      </dialog>
    </>
  );
};
