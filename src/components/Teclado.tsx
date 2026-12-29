import { useStore } from '@nanostores/preact';
import { useEffect, useState } from 'preact/hooks';
import { interpretarTecla, OCTAVA_MAX, OCTAVA_MIN, TECLAS } from '../lib/teclado';
import { $octava, $volumen, cambiarOctava, cambiarVolumen, cargarVolumen, tocarNota } from '../stores/teclado';
import { Perilla } from './Perilla';
import { Visualizador } from './Visualizador';

const POSICIONES = {
  1: 'left-[calc(100%/7*1-4%)]',
  2: 'left-[calc(100%/7*2-4%)]',
  4: 'left-[calc(100%/7*4-4%)]',
  5: 'left-[calc(100%/7*5-4%)]',
  6: 'left-[calc(100%/7*6-4%)]',
};

const TECLA = 'flex cursor-pointer touch-manipulation select-none flex-col items-center justify-end gap-2 border border-black pb-2 font-bold';
const BLANCA = `${TECLA} h-full min-w-0 flex-1 rounded-b-sm bg-tecla-clara text-fondo hover:bg-white active:bg-rosa data-[activa]:bg-rosa`;
const NEGRA = `${TECLA} absolute top-0 z-1 h-3/5 w-[8%] rounded-b-sm bg-tecla-oscura text-xs text-white hover:bg-panel active:bg-turquesa active:text-fondo data-[activa]:bg-turquesa data-[activa]:text-fondo`;
const BOTON_OCTAVA = 'size-10 cursor-pointer rounded-md border border-black bg-ambar text-xl font-bold text-fondo disabled:cursor-default disabled:opacity-40';

export default function Teclado() {
  const octava = useStore($octava);
  const volumen = useStore($volumen);

  const [activas, setActivas] = useState<string[]>([]);

  useEffect(() => {
    cargarVolumen();
    const alPulsar = (e: KeyboardEvent) => {
      // Sin esto, mantener una tecla agota las voces y Ctrl+F sonaría como nota.
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const accion = interpretarTecla(e.key);
      if (!accion) return;
      if ('octava' in accion) cambiarOctava(accion.octava);
      else {
        tocarNota(accion.nota);
        setActivas(actuales => [...actuales, accion.nota]);
      }
    };
    const alSoltar = (e: KeyboardEvent) => {
      const accion = interpretarTecla(e.key);
      if (accion && 'nota' in accion) setActivas(actuales => actuales.filter(nota => nota !== accion.nota));
    };
    // Al cambiar de ventana no llega el keyup.
    const soltarTodas = () => setActivas([]);
    window.addEventListener('keydown', alPulsar);
    window.addEventListener('keyup', alSoltar);
    window.addEventListener('blur', soltarTodas);
    return () => {
      window.removeEventListener('keydown', alPulsar);
      window.removeEventListener('keyup', alSoltar);
      window.removeEventListener('blur', soltarTodas);
    };
  }, []);

  return (
    <div class="flex w-full max-w-150 flex-col gap-4 rounded-xl border border-black bg-panel p-3 sm:p-5">
      <div class="flex items-center gap-3">
        <Visualizador />
        <Perilla etiqueta="Volumen" valor={volumen} onCambio={cambiarVolumen} />
      </div>
      <div class="flex items-center justify-center gap-4">
        <button type="button" class={BOTON_OCTAVA} aria-label="Bajar octava" disabled={octava === OCTAVA_MIN} onClick={() => cambiarOctava(octava - 1)}>-</button>
        <p class="text-xl">Octava: <output>{octava}</output></p>
        <button type="button" class={BOTON_OCTAVA} aria-label="Subir octava" disabled={octava === OCTAVA_MAX} onClick={() => cambiarOctava(octava + 1)}>+</button>
      </div>
      <div class="relative flex h-50 w-full">
        {TECLAS.map(t => (
          <button key={t.nota} type="button" data-activa={activas.includes(t.nota) || undefined} class={'posicion' in t ? `${NEGRA} ${POSICIONES[t.posicion]}` : BLANCA} onClick={() => tocarNota(t.nota)}>
            <span class="font-normal opacity-50">{t.tecla.toUpperCase()}</span>
            <span>{t.nota}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
