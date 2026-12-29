import { useRef } from 'preact/hooks';

interface Props {
  etiqueta: string;
  valor: number;
  onCambio: (valor: number) => void;
  compacta?: boolean;
  ocultarEtiqueta?: boolean;
  texto?: string;
  color?: string;
}

const PASOS: Record<string, number> = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 20, PageDown: -20, Home: -100, End: 100 };

export const Perilla = ({ etiqueta, valor, onCambio, compacta, ocultarEtiqueta, texto, color = 'text-rosa' }: Props) => {
  const arrastre = useRef<{ y: number; valor: number } | null>(null);
  const soltar = () => (arrastre.current = null);

  return (
    <div class="flex flex-col items-center gap-1">
      <div
        role="slider"
        tabIndex={0}
        aria-label={etiqueta}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={valor}
        aria-valuetext={texto}
        class={`${compacta ? 'size-10' : 'size-14'} shrink-0 cursor-ns-resize touch-none select-none rounded-full ${color} outline-offset-2`}
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          arrastre.current = { y: e.clientY, valor };
        }}
        onPointerMove={e => {
          if (arrastre.current) onCambio(arrastre.current.valor + arrastre.current.y - e.clientY);
        }}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onKeyDown={e => {
          const paso = PASOS[e.key];
          if (!paso) return;
          e.preventDefault();
          onCambio(valor + paso);
        }}
      >
        <svg viewBox="0 0 40 40" class="size-full" aria-hidden="true">
          <circle cx="20" cy="20" r="18" class="fill-fondo stroke-black" stroke-width="2" />
          <circle cx="20" cy="20" r="14" pathLength="360" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray={`${valor * 2.7} 360`} transform="rotate(135 20 20)" />
          <line x1="20" y1="20" x2="20" y2="9" class="stroke-white" stroke-width="3" stroke-linecap="round" transform={`rotate(${valor * 2.7 - 135} 20 20)`} />
        </svg>
      </div>
      <span class={ocultarEtiqueta ? 'sr-only' : 'text-center text-xs leading-tight'}>
        {etiqueta}
        {texto && <span class="block text-white/60">{texto}</span>}
      </span>
    </div>
  );
};
