import { CircleHelp, X } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { GUIAS, type RutaAyuda } from '../lib/ayuda';
import { Temas } from './ayuda/Temas';
import { BOTON, BOTON_ICONO } from './estilos';

// `alEntrar`: la primera vez se abre sola.
export const Ayuda = ({ de, alEntrar = false }: { de: RutaAyuda; alEntrar?: boolean }) => {
  const ventana = useRef<HTMLDialogElement>(null);
  // El contenido se monta al abrir: cerrada no pide capturas.
  const [abierta, setAbierta] = useState(false);
  const { titulo } = GUIAS[de];

  const abrir = () => {
    setAbierta(true);
    ventana.current!.showModal();
  };

  useEffect(() => {
    if (!alEntrar) return;
    const clave = `ruthebeat:ayuda:${de}`;
    // Con el almacenamiento bloqueado no se puede recordar: mejor no salir en cada visita.
    try {
      if (localStorage.getItem(clave)) return;
      localStorage.setItem(clave, '1');
    } catch {
      return;
    }
    // Después de que la ventana que la contiene se haya abierto.
    const cuadro = requestAnimationFrame(abrir);
    return () => cancelAnimationFrame(cuadro);
  }, [alEntrar]);

  return (
    <>
      <button type="button" class={`${BOTON_ICONO} bg-tecla-clara text-fondo`} aria-label="Ayuda" title="Ayuda" aria-haspopup="dialog" onClick={abrir}>
        <CircleHelp aria-hidden="true" size={20} />
      </button>
      <dialog
        ref={ventana}
        aria-label={titulo}
        class="m-auto max-h-[92dvh] w-[94vw] max-w-3xl flex-col rounded-xl border border-black bg-panel p-0 text-left text-sm font-normal text-white backdrop:bg-black/60 open:flex"
        onClose={() => setAbierta(false)}
        // Las teclas son de la ayuda: que no lleguen al instrumento ni al editor que está detrás.
        onKeyDown={e => e.stopPropagation()}
        onClick={e => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div class="flex items-center justify-between gap-2 border-b border-black p-3">
          <h2 class="text-base font-bold">{titulo}</h2>
          <button type="button" class={`${BOTON_ICONO} bg-tecla-clara text-fondo`} aria-label="Cerrar" title="Cerrar" onClick={() => ventana.current!.close()}>
            <X aria-hidden="true" size={20} />
          </button>
        </div>
        <div class="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain p-3">
          {abierta && <Temas de={de} />}
          <button type="button" class={`${BOTON} shrink-0 self-center bg-ambar text-fondo`} onClick={() => ventana.current!.close()}>Entendido</button>
        </div>
      </dialog>
    </>
  );
};
