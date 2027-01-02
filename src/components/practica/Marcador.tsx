import { multiplicador, type Golpe, type Marcador as Datos } from '../../lib/marcador';

const AVISOS: Record<Golpe, [string, string]> = {
  justo: ['A tiempo', 'text-turquesa'],
  temprano: ['Temprano', 'text-ambar'],
  tarde: ['Tarde', 'text-ambar'],
  fallado: ['Fallada', 'text-rosa'],
  demas: ['De más', 'text-rosa'],
};

export interface Estado extends Datos {
  golpe?: Golpe;
  // Cuenta los golpes: reinicia la animación del aviso.
  n: number;
}

interface Props {
  estado: Estado;
  // Segundos que faltan para empezar; 0 si ya empezó.
  cuenta: number;
  // El resultado de la vuelta anterior, al repetir.
  anterior: number | null;
}

const CIFRA = 'text-3xl font-bold tabular-nums drop-shadow-[0_0_0.5rem_var(--color-ambar)] lg:text-6xl';
const DEGRADADO = 'bg-linear-to-b from-white via-ambar to-rosa bg-clip-text text-transparent';
const ROTULO = 'text-xs font-bold text-white/60 uppercase';

export const Marcador = ({ estado: { combo, puntos, golpe, n }, cuenta, anterior }: Props) => (
  <div class="pointer-events-none relative flex flex-1 flex-col justify-between">
    <div class="flex items-start justify-between gap-2 lg:my-auto lg:px-[5%]">
      <p class="flex flex-col items-start">
        <span class={`${CIFRA} text-ambar`}>
          <span class={DEGRADADO}>{combo}</span>
          <span class="ml-1 text-base lg:text-2xl">x{multiplicador(combo)}</span>
        </span>
        <span class={ROTULO}>Combo</span>
      </p>
      <p class="flex flex-col items-end">
        <span class={CIFRA}>
          <span class={DEGRADADO}>{puntos}</span>
        </span>
        <span class={ROTULO}>Puntos</span>
        {anterior !== null && <span class="mt-1 text-sm font-bold text-turquesa">Anterior: {anterior} %</span>}
      </p>
    </div>
    {cuenta > 0 && <p class="absolute inset-x-0 top-1/3 text-center text-4xl font-bold">Empieza en {cuenta}</p>}
    <p class="absolute inset-x-0 bottom-24 flex justify-center corto:bottom-8" aria-live="polite">
      {golpe && (
        <span key={n} class={`animate-golpe text-2xl font-black uppercase italic motion-reduce:animate-none lg:text-4xl ${AVISOS[golpe][1]}`}>
          {AVISOS[golpe][0]}
        </span>
      )}
    </p>
  </div>
);
