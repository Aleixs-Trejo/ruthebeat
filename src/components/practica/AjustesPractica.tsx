import { Play } from 'lucide-preact';
import { BOTON } from '../estilos';

export const VELOCIDADES = [0.5, 0.75, 1];

export interface Ajustes {
  velocidad: number;
  // Texto: con el foco, los campos pueden quedar vacíos.
  desde: string;
  hasta: string;
  repetir: boolean;
}

interface Props {
  ajustes: Ajustes;
  alCambiar: (ajustes: Ajustes) => void;
  // Con BPM el tramo va por compases; sin él, por segundos.
  porCompas: boolean;
  maximo: number;
  record: number | null;
  alEmpezar: () => void;
}

export const AjustesPractica = ({ ajustes, alCambiar, porCompas, maximo, record, alEmpezar }: Props) => {
  const minimo = porCompas ? 1 : 0;
  const campo = (clave: 'desde' | 'hasta', nombre: string, vacio: number) => (
    <label class="flex items-center gap-2">
      {nombre}
      <input
        type="number"
        inputMode="numeric"
        min={minimo}
        max={maximo}
        class="min-h-10 w-20 rounded-md border border-black bg-tecla-clara px-2 text-right text-base text-fondo tabular-nums"
        value={ajustes[clave]}
        onFocus={e => Number(e.currentTarget.value) === 0 && alCambiar({ ...ajustes, [clave]: '' })}
        onInput={e => alCambiar({ ...ajustes, [clave]: e.currentTarget.value })}
        onBlur={e => {
          const escrito = e.currentTarget.value;
          const valor = escrito === '' ? vacio : Math.min(maximo, Math.max(minimo, Math.round(Number(escrito)) || minimo));
          alCambiar({ ...ajustes, [clave]: String(valor) });
        }}
      />
    </label>
  );

  return (
    <div class="m-auto flex flex-col items-center gap-3 text-sm">
      {record !== null && <p class="font-bold text-ambar">Tu récord: {record} %</p>}
      <div role="group" aria-label="Velocidad" class="flex gap-1">
        {VELOCIDADES.map(v => (
          <button key={v} type="button" class={`${BOTON} ${ajustes.velocidad === v ? 'bg-turquesa text-fondo' : 'bg-panel text-white'}`} aria-pressed={ajustes.velocidad === v} onClick={() => alCambiar({ ...ajustes, velocidad: v })}>
            {v * 100} %
          </button>
        ))}
      </div>
      <fieldset class="flex flex-wrap justify-center gap-3">
        <legend class="mb-1 w-full text-center">{porCompas ? 'Del compás' : 'Del segundo'}</legend>
        {campo('desde', 'Desde', minimo)}
        {campo('hasta', 'Hasta', maximo)}
      </fieldset>
      <label class="flex min-h-10 cursor-pointer items-center gap-2">
        <input type="checkbox" class="size-5 accent-ambar" checked={ajustes.repetir} onChange={e => alCambiar({ ...ajustes, repetir: e.currentTarget.checked })} />
        Repetir el tramo
      </label>
      <button type="button" class={`${BOTON} bg-ambar text-fondo`} onClick={alEmpezar}>
        <Play aria-hidden="true" size={18} />
        Empezar
      </button>
      <p class="max-w-xs text-center text-white/60">El récord cuenta solo la canción completa al 100 %.</p>
    </div>
  );
};
