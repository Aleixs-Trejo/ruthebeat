import type { LucideIcon } from 'lucide-preact';
import { useRef } from 'preact/hooks';
import { queAgarra } from '../lib/grabacion';

interface Props {
  onda: number[];
  duracion: number;
  // Sin bordes, solo queda la línea.
  tramo?: { inicio: number; fin: number };
  marca: number;
  etiqueta: string;
  paso?: number;
  alBorde?: (borde: 'inicio' | 'fin', segundos: number) => void;
  alMarca: (segundos: number) => void;
}

const BORDE = 'absolute inset-y-0 flex w-2.5 cursor-ew-resize items-center justify-center bg-ambar after:h-1/3 after:w-0.5 after:bg-fondo';

export const Onda = ({ onda, duracion, tramo, marca, etiqueta, paso = 0.5, alBorde, alMarca }: Props) => {
  const arrastre = useRef<'inicio' | 'fin' | 'posicion'>(undefined);
  const ancho = onda.length;
  const x = (segundos: number) => (segundos / duracion) * ancho;
  const porcentaje = (segundos: number) => `${(segundos / duracion) * 100}%`;

  const arrastrar = (e: PointerEvent) => {
    const caja = (e.currentTarget as Element).getBoundingClientRect();
    const segundos = Math.min(1, Math.max(0, (e.clientX - caja.left) / caja.width)) * duracion;
    if (arrastre.current === 'posicion') alMarca(segundos);
    else alBorde?.(arrastre.current!, segundos);
  };
  const soltar = () => (arrastre.current = undefined);

  return (
    <div
      class="relative h-14 w-full shrink-0 cursor-pointer touch-none select-none [@media(min-height:500px)]:h-24"
      onPointerDown={e => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const caja = e.currentTarget.getBoundingClientRect();
        const enPixeles = (segundos: number) => (segundos / duracion) * caja.width;
        arrastre.current = queAgarra(e.clientX - caja.left, e.clientY - caja.top, {
          inicio: tramo ? enPixeles(tramo.inicio) : -999,
          fin: tramo ? enPixeles(tramo.fin) : -999,
          posicion: enPixeles(marca),
        });
        arrastrar(e);
      }}
      onPointerMove={e => arrastre.current && arrastrar(e)}
      onPointerUp={soltar}
      onPointerCancel={soltar}
    >
      <svg viewBox={`0 0 ${ancho} 40`} preserveAspectRatio="none" class="size-full rounded-md border border-black bg-fondo" aria-hidden="true">
        {onda.map((pico, i) => (
          <rect key={i} x={i + 0.15} width="0.7" y={20 - Math.max(0.5, pico * 19)} height={Math.max(1, pico * 38)} class="fill-turquesa" />
        ))}
        {tramo && (
          <>
            <rect width={x(tramo.inicio)} height="40" class="fill-black opacity-70" />
            <rect x={x(tramo.fin)} width={ancho - x(tramo.fin)} height="40" class="fill-black opacity-70" />
          </>
        )}
      </svg>
      {/* Cada borde crece hacia dentro del tramo para no salirse de la onda. */}
      {tramo && (
        <>
          <span aria-hidden="true" class={`${BORDE} rounded-l-md`} style={{ left: porcentaje(tramo.inicio) }} />
          <span aria-hidden="true" class={`${BORDE} -translate-x-full rounded-r-md`} style={{ left: porcentaje(tramo.fin) }} />
        </>
      )}
      <div
        role="slider"
        tabIndex={0}
        aria-label={etiqueta}
        aria-valuemin={0}
        aria-valuemax={Math.round(duracion * 10) / 10}
        aria-valuenow={Math.round(marca * 100) / 100}
        aria-valuetext={`${marca.toFixed(2)} segundos`}
        class="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white before:absolute before:-top-1 before:left-1/2 before:size-3.5 before:-translate-x-1/2 before:rounded-full before:border before:border-black before:bg-white"
        style={{ left: porcentaje(marca) }}
        onKeyDown={e => {
          const destino = { ArrowLeft: marca - paso, ArrowRight: marca + paso, Home: 0, End: duracion }[e.key];
          if (destino === undefined) return;
          e.preventDefault();
          alMarca(destino);
        }}
      />
    </div>
  );
};

export const Deslizador = ({ etiqueta, Icono, valor, maximo, paso = 0.05, unidad = 's', alCambiar }: { etiqueta: string; Icono?: LucideIcon; valor: number; maximo: number; paso?: number; unidad?: string; alCambiar: (valor: number) => void }) => (
  <label class="flex min-h-8 items-center gap-2 text-sm" title={etiqueta}>
    {Icono ? (
      <>
        <Icono aria-hidden="true" size={18} class="shrink-0" />
        <span class="sr-only">{etiqueta}</span>
      </>
    ) : (
      <span class="w-20 shrink-0">{etiqueta}</span>
    )}
    <input type="range" class="min-w-0 flex-1 accent-ambar" min="0" max={maximo} step={paso} value={valor} aria-valuetext={`${valor} ${unidad}`} onInput={e => alCambiar(Number(e.currentTarget.value))} />
    <span class="w-16 shrink-0 text-right tabular-nums">{unidad === 's' ? valor.toFixed(1) : valor} {unidad}</span>
  </label>
);
