import { useStore } from '@nanostores/preact';
import { Redo2, Undo2 } from 'lucide-preact';
import { useEffect } from 'preact/hooks';
import { $pasos, deshacerPaso, rehacerPaso } from '../stores/pasos';
import { Ayuda } from './Ayuda';
import { BOTON_ICONO } from './estilos';

export const DeshacerEstudio = ({ ocupado }: { ocupado: boolean }) => {
  const { pasado, futuro } = useStore($pasos);

  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      const tecla = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey) || (tecla !== 'z' && tecla !== 'y')) return;
      // Con una ventana abierta o escribiendo, Ctrl+Z es de ahí.
      if (document.querySelector('dialog[open]') || (e.target as Element).matches('input:not([type="range"]), textarea, select')) return;
      e.preventDefault();
      void (tecla === 'y' || e.shiftKey ? rehacerPaso : deshacerPaso)();
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, []);

  const boton = `${BOTON_ICONO} bg-tecla-clara text-fondo disabled:opacity-40`;
  return (
    <div class="flex justify-end gap-1">
      <Ayuda de="estudio" />
      <button type="button" class={boton} aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={ocupado || !pasado.length} onClick={() => void deshacerPaso()}>
        <Undo2 aria-hidden="true" size={18} />
      </button>
      <button type="button" class={boton} aria-label="Rehacer" title="Rehacer (Ctrl+Y)" disabled={ocupado || !futuro.length} onClick={() => void rehacerPaso()}>
        <Redo2 aria-hidden="true" size={18} />
      </button>
    </div>
  );
};
