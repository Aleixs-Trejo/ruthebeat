import { Drum, FileMusic, Piano, Trash } from 'lucide-preact';
import type { Pista } from '../lib/proyecto';
import { borrarPista, cambiarPista } from '../stores/estudio';
import { BOTON_ICONO } from './estilos';

const ICONOS = { teclado: Piano, bateria: Drum, archivo: FileMusic };

export const FilaPista = ({ pista, onda }: { pista: Pista; onda: number[] }) => {
  const Icono = ICONOS[pista.origen];
  const interruptor = (activo: boolean, color: string) => `${BOTON_ICONO} font-bold ${activo ? `${color} text-fondo` : 'bg-fondo text-white'}`;

  return (
    <li class="flex flex-col gap-1 rounded-lg border border-black bg-panel p-2 md:grid md:grid-cols-2 md:items-center md:gap-3">
      <div class="flex min-w-0 flex-col gap-1">
        <div class="flex items-center gap-1">
          <Icono aria-hidden="true" size={20} class="shrink-0 text-ambar" />
          <input
            type="text"
            aria-label="Nombre de la pista"
            maxLength={40}
            autoComplete="off"
            class="min-h-10 min-w-0 flex-1 rounded-md border border-black bg-fondo px-2 text-base"
            value={pista.nombre}
            // Vacío no sirve: vuelve el nombre anterior.
            onBlur={e => {
              const nombre = e.currentTarget.value.trim();
              if (!nombre) e.currentTarget.value = pista.nombre;
              else if (nombre !== pista.nombre) void cambiarPista(pista.id, { nombre });
            }}
          />
          <button type="button" class={interruptor(pista.silenciada, 'bg-rosa')} aria-label="Silenciar" title="Silenciar" aria-pressed={pista.silenciada} onClick={() => cambiarPista(pista.id, { silenciada: !pista.silenciada })}>M</button>
          <button type="button" class={interruptor(pista.sola, 'bg-turquesa')} aria-label="Solo esta pista" title="Solo" aria-pressed={pista.sola} onClick={() => cambiarPista(pista.id, { sola: !pista.sola })}>S</button>
          <button type="button" class={`${BOTON_ICONO} bg-tecla-clara text-fondo`} aria-label={`Borrar ${pista.nombre}`} title="Borrar" onClick={() => confirm(`¿Borrar la pista «${pista.nombre}»?`) && void borrarPista(pista.id)}>
            <Trash aria-hidden="true" size={18} />
          </button>
        </div>
        <svg viewBox={`0 0 ${onda.length || 1} 40`} preserveAspectRatio="none" class="h-10 w-full rounded-md border border-black bg-fondo" aria-hidden="true">
          {onda.map((pico, i) => (
            <rect key={i} x={i + 0.15} width="0.7" y={20 - Math.max(0.5, pico * 19)} height={Math.max(1, pico * 38)} class="fill-turquesa" />
          ))}
        </svg>
      </div>
      {/* Se aplica al soltar: volver a mezclar en cada paso trabaría el arrastre. */}
      <div>
        <AlSoltar etiqueta="Volumen" valor={pista.volumen} minimo={0} maximo={100} paso={1} unidad="%" alAplicar={volumen => cambiarPista(pista.id, { volumen })} />
        <AlSoltar etiqueta="Entrada" valor={pista.desfase} minimo={-1000} maximo={1000} paso={5} unidad="ms" alAplicar={desfase => cambiarPista(pista.id, { desfase })} />
      </div>
    </li>
  );
};

const AlSoltar = ({ etiqueta, valor, minimo, maximo, paso, unidad, alAplicar }: { etiqueta: string; valor: number; minimo: number; maximo: number; paso: number; unidad: string; alAplicar: (valor: number) => void }) => (
  <label class="flex min-h-8 items-center gap-2 text-sm">
    <span class="w-16 shrink-0">{etiqueta}</span>
    <input type="range" class="min-w-0 flex-1 accent-ambar" min={minimo} max={maximo} step={paso} value={valor} aria-valuetext={`${valor} ${unidad}`} onChange={e => alAplicar(Number(e.currentTarget.value))} />
    <span class="w-16 shrink-0 text-right tabular-nums">
      {valor} {unidad}
    </span>
  </label>
);
