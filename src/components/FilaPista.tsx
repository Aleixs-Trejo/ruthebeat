import { ChevronDown, ChevronUp, Copy, Drum, FileMusic, Pencil, Piano, SlidersHorizontal, Trash } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { KITS, leerKit } from '../lib/bateria';
import { INSTRUMENTOS, leerInstrumento } from '../lib/instrumentos';
import { AJUSTES } from '../lib/notas';
import type { Pista } from '../lib/proyecto';
import { borrarPista, cambiarPista, duplicarPista, moverPista, regenerarPista } from '../stores/estudio';
import { confirmar } from '../stores/confirmacion';
import { AlSoltar } from './AlSoltar';
import { Automatizar } from './Automatizar';
import { Practica } from './Practica';
import { BOTON, BOTON_ICONO } from './estilos';

const SELECTOR = 'min-h-10 min-w-0 flex-1 cursor-pointer rounded-md border border-black bg-turquesa px-2 font-bold text-fondo disabled:opacity-40';

const ICONOS = { teclado: Piano, bateria: Drum, archivo: FileMusic };

interface Props {
  pista: Pista;
  onda: number[];
  bpm: number | null;
  ocupado: boolean;
  alEditar: () => void;
  primera: boolean;
  ultima: boolean;
}

export const FilaPista = ({ pista, onda, bpm, ocupado, alEditar, primera, ultima }: Props) => {
  const Icono = ICONOS[pista.origen];
  // En el teléfono los controles van plegados: con varias pistas la lista sería interminable.
  const [abierta, setAbierta] = useState(false);
  const interruptor = (activo: boolean, color: string) => `${BOTON_ICONO} font-bold ${activo ? `${color} text-fondo` : 'bg-fondo text-white'}`;

  return (
    <li class="flex flex-col gap-1 rounded-lg border border-black bg-panel p-2 md:grid md:grid-cols-2 md:gap-3">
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
          <button type="button" class={`${BOTON_ICONO} bg-tecla-clara text-fondo`} aria-label={`Borrar ${pista.nombre}`} title="Borrar" onClick={async () => (await confirmar(`¿Borrar la pista «${pista.nombre}»?`, 'Borrar')) && void borrarPista(pista.id)}>
            <Trash aria-hidden="true" size={18} />
          </button>
        </div>
        <svg viewBox={`0 0 ${onda.length || 1} 40`} preserveAspectRatio="none" class="h-10 w-full rounded-md border border-black bg-fondo md:h-0 md:min-h-10 md:flex-1" aria-hidden="true">
          {onda.map((pico, i) => (
            <rect key={i} x={i + 0.15} width="0.7" y={20 - Math.max(0.5, pico * 19)} height={Math.max(1, pico * 38)} class="fill-turquesa" />
          ))}
        </svg>
        <div class="flex justify-end gap-1">
          {[
            { nombre: 'Subir', Icono: ChevronUp, falta: primera, hacer: () => moverPista(pista.id, -1) },
            { nombre: 'Bajar', Icono: ChevronDown, falta: ultima, hacer: () => moverPista(pista.id, 1) },
            { nombre: 'Duplicar', Icono: Copy, falta: ocupado, hacer: () => duplicarPista(pista.id) },
          ].map(a => (
            <button key={a.nombre} type="button" class={`${BOTON_ICONO} bg-fondo text-white`} aria-label={`${a.nombre} ${pista.nombre}`} title={a.nombre} disabled={a.falta} onClick={() => void a.hacer()}>
              <a.Icono aria-hidden="true" size={18} />
            </button>
          ))}
        </div>
      </div>
      {/* Se aplica al soltar: volver a mezclar en cada paso trabaría el arrastre. */}
      <button type="button" class={`${BOTON} justify-center bg-fondo text-white md:hidden`} aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>
        {abierta ? <ChevronUp aria-hidden="true" size={18} /> : <SlidersHorizontal aria-hidden="true" size={18} />}
        {abierta ? 'Ocultar controles' : 'Controles'}
      </button>
      <div class={`${abierta ? '' : 'hidden'} md:block`}>
        <AlSoltar etiqueta="Volumen" valor={pista.volumen} minimo={0} maximo={100} paso={1} unidad="%" alAplicar={volumen => cambiarPista(pista.id, { volumen })} />
        <AlSoltar etiqueta="Paneo" valor={pista.paneo ?? 0} minimo={-100} maximo={100} paso={10} texto={v => (v ? `${v < 0 ? 'Izq.' : 'Der.'} ${Math.abs(v)}` : 'Centro')} alAplicar={paneo => cambiarPista(pista.id, { paneo })} />
        <AlSoltar escribible etiqueta="Entrada" valor={pista.desfase} minimo={-1000} maximo={1000} paso={5} unidad="ms" alAplicar={desfase => cambiarPista(pista.id, { desfase })} />
        {bpm && <Automatizar pista={pista} />}
        {!!pista.notas?.length && <Practica pista={pista} />}
        {pista.notas && (
          <div class="mt-1 flex flex-wrap items-center gap-2 text-sm">
            {!pista.secuencia && (
            <label class="flex min-w-0 flex-1 items-center gap-2">
              <span class="w-16 shrink-0">Ajustar</span>
              <select class={SELECTOR} disabled={!bpm || ocupado} value={pista.ajuste ?? 0} onChange={e => regenerarPista(pista.id, { ajuste: Number(e.currentTarget.value) })}>
                {AJUSTES.map(a => (
                  <option key={a.valor} value={a.valor}>{a.nombre}</option>
                ))}
              </select>
            </label>
            )}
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
            {!bpm && !pista.secuencia && <p class="w-full text-white/70">Pon el BPM del proyecto para ajustar al ritmo.</p>}
          </div>
        )}
        {pista.secuencia && (
          <button type="button" class={`${BOTON} mt-1 w-full bg-ambar text-fondo`} onClick={alEditar}>
            <Pencil aria-hidden="true" size={18} />
            Editar notas
          </button>
        )}
      </div>
    </li>
  );
};
