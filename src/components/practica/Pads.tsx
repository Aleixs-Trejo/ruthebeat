import type { Ref } from 'preact';
import { etiquetaTecla } from '../../lib/bateria';
import type { Carril } from '../../lib/practica';
import { BOMBO, claro, colorDe } from './colores';

interface Props {
  carriles: Carril[];
  codigoDe: (carril: Carril, i: number) => string;
  alTocar: (i: number) => void;
  base: Ref<HTMLDivElement>;
}

const PAD =
  'flex min-w-0 cursor-pointer touch-none items-center justify-center overflow-hidden rounded-b-2xl border-2 border-(--carril) bg-linear-to-b from-(--carril)/55 via-(--carril)/15 to-fondo text-white shadow-[inset_0_2px_0_var(--luz),0_0_1rem_-0.25rem_var(--carril)] select-none active:from-(--luz) active:via-(--carril) active:to-(--carril) active:text-fondo';

export const Pads = ({ carriles, codigoDe, alTocar, base }: Props) => {
  // Con muchos carriles en el teléfono, los nombres van de pie.
  const apretados = carriles.filter(c => c.pieza !== 'bombo').length > 6;
  const pad = (carril: Carril, i: number, forma: string, ancho: boolean) => {
    const color = ancho ? BOMBO : colorDe(i);
    return (
      <button
        key={i}
        type="button"
        class={`${PAD} ${forma}`}
        style={{ '--carril': color, '--luz': claro(color) }}
        aria-label={carril.nombre}
        onPointerDown={() => alTocar(i)}
      >
        <span class={`max-w-full truncate text-xs font-bold ${!ancho && apretados ? 'max-h-18 [writing-mode:vertical-rl] sm:[writing-mode:horizontal-tb] corto:[writing-mode:horizontal-tb]' : ''}`}>{carril.nombre}</span>
        <span class={`text-[0.65rem] opacity-70 ${!ancho && apretados ? 'hidden sm:block corto:block' : ''}`}>{etiquetaTecla(codigoDe(carril, i))}</span>
      </button>
    );
  };
  return (
    <div ref={base} class="relative mx-auto flex w-full max-w-3xl shrink-0 flex-col gap-1">
      <div class="flex">{carriles.map((c, i) => c.pieza !== 'bombo' && pad(c, i, 'h-20 flex-1 flex-col corto:h-12', false))}</div>
      {carriles.map((c, i) => c.pieza === 'bombo' && pad(c, i, 'h-12 w-full gap-2 corto:h-9', true))}
    </div>
  );
};
