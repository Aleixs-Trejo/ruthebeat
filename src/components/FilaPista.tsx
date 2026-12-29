import { Drum, FileMusic, Piano, Trash } from 'lucide-preact';
import { KITS, leerKit } from '../lib/bateria';
import { INSTRUMENTOS, leerInstrumento } from '../lib/instrumentos';
import { AJUSTES } from '../lib/notas';
import type { Pista } from '../lib/proyecto';
import { borrarPista, cambiarPista, regenerarPista } from '../stores/estudio';
import { BOTON_ICONO } from './estilos';

const SELECTOR = 'min-h-10 min-w-0 flex-1 cursor-pointer rounded-md border border-black bg-turquesa px-2 font-bold text-fondo disabled:opacity-40';

const ICONOS = { teclado: Piano, bateria: Drum, archivo: FileMusic };

export const FilaPista = ({ pista, onda, bpm, ocupado }: { pista: Pista; onda: number[]; bpm: number | null; ocupado: boolean }) => {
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
        <AlSoltar escribible etiqueta="Entrada" valor={pista.desfase} minimo={-1000} maximo={1000} paso={5} unidad="ms" alAplicar={desfase => cambiarPista(pista.id, { desfase })} />
        {pista.notas && (
          <div class="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <label class="flex min-w-0 flex-1 items-center gap-2">
              <span class="w-16 shrink-0">Ajustar</span>
              <select class={SELECTOR} disabled={!bpm || ocupado} value={pista.ajuste ?? 0} onChange={e => regenerarPista(pista.id, { ajuste: Number(e.currentTarget.value) })}>
                {AJUSTES.map(a => (
                  <option key={a.valor} value={a.valor}>{a.nombre}</option>
                ))}
              </select>
            </label>
            <select
              class={SELECTOR}
              aria-label={pista.origen === 'bateria' ? 'Kit' : 'Instrumento'}
              disabled={ocupado}
              value={pista.kit ?? pista.instrumento}
              onChange={e => {
                const valor = e.currentTarget.value;
                void regenerarPista(pista.id, pista.origen === 'bateria' ? { kit: leerKit(valor) } : { instrumento: leerInstrumento(valor) });
              }}
            >
              {(pista.origen === 'bateria' ? KITS : INSTRUMENTOS).map(o => (
                <option key={o.id} value={o.id}>{o.nombre}</option>
              ))}
            </select>
            {!bpm && <p class="w-full text-white/70">Pon el BPM del proyecto para ajustar al ritmo.</p>}
          </div>
        )}
      </div>
    </li>
  );
};

interface Ajuste {
  etiqueta: string;
  valor: number;
  minimo: number;
  maximo: number;
  paso: number;
  unidad: string;
  // Además del deslizador, un campo para teclear el valor.
  escribible?: boolean;
  alAplicar: (valor: number) => void;
}

const AlSoltar = ({ etiqueta, valor, minimo, maximo, paso, unidad, escribible, alAplicar }: Ajuste) => {
  const teclear = (campo: HTMLInputElement) => {
    const nuevo = Math.min(maximo, Math.max(minimo, Math.round(Number(campo.value) || 0)));
    campo.value = String(nuevo);
    if (nuevo !== valor) alAplicar(nuevo);
  };

  return (
    <div class="flex min-h-8 items-center gap-2 text-sm">
      <span class="w-16 shrink-0" aria-hidden="true">{etiqueta}</span>
      <input type="range" class="min-w-0 flex-1 accent-ambar" aria-label={etiqueta} min={minimo} max={maximo} step={paso} value={valor} aria-valuetext={`${valor} ${unidad}`} onChange={e => alAplicar(Number(e.currentTarget.value))} />
      {escribible ? (
        <span class="flex shrink-0 items-center gap-1">
          <input
            // Se vuelve a crear al cambiar el valor desde el deslizador.
            key={valor}
            type="number"
            aria-label={`${etiqueta} en ${unidad}`}
            class="min-h-9 w-20 rounded-md border border-black bg-fondo px-2 text-right text-base tabular-nums"
            min={minimo}
            max={maximo}
            defaultValue={valor}
            onFocus={e => valor === 0 && (e.currentTarget.value = '')}
            onBlur={e => teclear(e.currentTarget)}
            onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
          />
          {unidad}
        </span>
      ) : (
        <span class="w-16 shrink-0 text-right tabular-nums">
          {valor} {unidad}
        </span>
      )}
    </div>
  );
};
