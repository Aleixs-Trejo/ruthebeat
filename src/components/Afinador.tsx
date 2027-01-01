import { Mic, MicOff } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { escuchar } from '../audio/afinador';
import { aNota } from '../lib/afinador';
import { BOTON } from './estilos';

// Dentro de este margen se da por afinado.
const MARGEN = 5;

export const Afinador = () => {
  const [activo, setActivo] = useState(false);
  const [error, setError] = useState('');
  const [hz, setHz] = useState<number | null>(null);
  const apagar = useRef<(() => void) | null>(null);
  // Cambia al apagar: un permiso que llega tarde no debe dejar el micrófono abierto.
  const turno = useRef(0);

  const detener = () => {
    turno.current++;
    apagar.current?.();
    apagar.current = null;
    setActivo(false);
    setHz(null);
  };

  const empezar = async () => {
    const mio = ++turno.current;
    setError('');
    setActivo(true);
    try {
      // La última nota se queda a la vista cuando la cuerda se apaga.
      const cerrar = await escuchar(oido => oido && setHz(oido));
      if (mio === turno.current) apagar.current = cerrar;
      else cerrar();
    } catch (e) {
      if (mio !== turno.current) return;
      setActivo(false);
      setError((e as Error).name === 'NotAllowedError' ? 'Sin permiso para usar el micrófono. Actívalo en el navegador.' : 'No se pudo usar el micrófono.');
    }
  };

  useEffect(() => detener, []);

  const nota = hz ? aNota(hz) : null;
  const afinada = !!nota && Math.abs(nota.centesimas) <= MARGEN;

  return (
    <div class="flex flex-col items-center gap-5 rounded-xl border border-black bg-panel p-5 text-center">
      <output class={`text-7xl font-bold tabular-nums ${afinada ? 'text-turquesa' : 'text-white'}`} aria-label="Nota">
        {nota?.nombre ?? '—'}
      </output>
      <div class="relative h-8 w-full rounded-md border border-black bg-fondo" aria-hidden="true">
        <span class="absolute inset-y-0 left-1/2 w-px bg-white/40" />
        {nota && <span class={`absolute inset-y-1 w-2 -translate-x-1/2 rounded-sm transition-[left] ${afinada ? 'bg-turquesa' : 'bg-rosa'}`} style={{ left: `${50 + Math.max(-50, Math.min(50, nota.centesimas))}%` }} />}
      </div>
      <p class="text-sm text-white/70" aria-live="polite">
        {!nota ? 'Toca una sola cuerda o nota.' : afinada ? 'Afinada' : nota.centesimas < 0 ? 'Grave: sube la nota' : 'Aguda: baja la nota'}
        {hz && <span class="block tabular-nums">{hz.toFixed(1)} Hz</span>}
      </p>
      <button type="button" class={`${BOTON} ${activo ? 'bg-rosa text-fondo' : 'bg-turquesa text-fondo'}`} onClick={() => (activo ? detener() : empezar())}>
        {activo ? <MicOff aria-hidden="true" size={16} /> : <Mic aria-hidden="true" size={16} />}
        {activo ? 'Apagar micrófono' : 'Usar micrófono'}
      </button>
      {error && <p class="text-sm text-ambar" role="alert">{error}</p>}
      <p class="text-xs text-white/60">El sonido no se graba ni sale de tu dispositivo.</p>
    </div>
  );
};
