import type { LucideIcon } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';

interface Props<T extends string> {
  etiqueta: string;
  pestanas: { id: T; nombre: string; Icono: LucideIcon }[];
  activa: T;
  alCambiar: (id: T) => void;
  children: ComponentChildren;
}

export const Pestanas = <T extends string>({ etiqueta, pestanas, activa, alCambiar, children }: Props<T>) => {
  const id = useId();

  const alTeclear = (e: KeyboardEvent) => {
    const paso = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!paso) return;
    e.preventDefault();
    const i = (pestanas.findIndex(p => p.id === activa) + paso + pestanas.length) % pestanas.length;
    alCambiar(pestanas[i]!.id);
    (e.currentTarget as HTMLElement).querySelectorAll('button')[i]!.focus();
  };

  return (
    <div class="flex flex-col gap-2">
      <div role="tablist" aria-label={etiqueta} class="flex gap-1 border-b border-white/20" onKeyDown={alTeclear}>
        {pestanas.map(({ id: pestana, nombre, Icono }) => (
          <button
            key={pestana}
            type="button"
            role="tab"
            id={`${id}-${pestana}`}
            aria-controls={`${id}-panel`}
            aria-selected={pestana === activa}
            tabIndex={pestana === activa ? 0 : -1}
            class={`flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 border-b-2 text-sm font-bold ${pestana === activa ? 'border-ambar text-ambar' : 'border-transparent text-white/70'}`}
            onClick={() => alCambiar(pestana)}
          >
            <Icono aria-hidden="true" size={16} />
            {nombre}
          </button>
        ))}
      </div>
      {/* Altura mínima para que la ventana no salte al cambiar de pestaña. */}
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${activa}`} class="flex min-h-28 flex-col justify-center gap-2">
        {children}
      </div>
    </div>
  );
};
