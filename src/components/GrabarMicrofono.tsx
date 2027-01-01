import { Mic, Square } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { grabarMicrofono } from '../audio/microfono';
import { activarAudio } from '../audio/motor';
import { retenerPantalla } from '../audio/vigilia';
import { DURACION_MAXIMA, reloj } from '../lib/grabacion';
import { buscar, cargarArchivo, detener, fijarSeccion, reproducir } from '../stores/estudio';
import { avisar } from '../stores/toast';
import { BOTON } from './estilos';

// Lo que tarda en arrancar la reproducción, más lo que tarda en oírse: la toma se adelanta eso.
const atraso = (salida: number) => -Math.min(1000, Math.round((0.1 + salida) * 1000));

export const GrabarMicrofono = ({ ocupado }: { ocupado: boolean }) => {
  const [segundos, setSegundos] = useState<number | null>(null);
  const [preparando, setPreparando] = useState(false);
  const toma = useRef<{ cerrar: () => Promise<Blob>; reloj: ReturnType<typeof setInterval>; soltar: () => void; desfase: number } | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const vivo = useRef(true);

  const terminar = async (guardar: boolean) => {
    const actual = toma.current;
    if (!actual) return;
    toma.current = null;
    clearInterval(actual.reloj);
    actual.soltar();
    detener();
    buscar(0);
    dialogo.current?.close();
    setSegundos(null);
    const audio = await actual.cerrar();
    if (guardar) await cargarArchivo(new File([audio], 'Micrófono', { type: audio.type }), actual.desfase);
  };

  const empezar = async () => {
    setPreparando(true);
    try {
      await activarAudio();
      detener();
      fijarSeccion(null);
      buscar(0);
      const { cerrar } = await grabarMicrofono();
      if (!vivo.current) return void cerrar();
      // Sin pistas no suena nada y no hay atraso que compensar.
      await reproducir();
      const contexto = new AudioContext();
      const salida = contexto.outputLatency || 0;
      void contexto.close();
      const inicio = Date.now();
      toma.current = {
        cerrar,
        desfase: atraso(salida),
        soltar: retenerPantalla(),
        reloj: setInterval(() => {
          const van = (Date.now() - inicio) / 1000;
          setSegundos(van);
          if (van >= DURACION_MAXIMA) void terminar(true);
        }, 250),
      };
      setSegundos(0);
      dialogo.current?.showModal();
    } catch (e) {
      avisar((e as Error).name === 'NotAllowedError' ? 'Sin permiso para usar el micrófono. Actívalo en el navegador.' : 'No se pudo usar el micrófono.');
    } finally {
      setPreparando(false);
    }
  };

  useEffect(
    () => () => {
      vivo.current = false;
      void terminar(false);
    },
    [],
  );

  return (
    <>
      <button type="button" class={`${BOTON} bg-rosa text-fondo`} disabled={ocupado || preparando || segundos !== null} onClick={empezar}>
        <Mic aria-hidden="true" size={18} />
        Micrófono
      </button>
      {/* Escape no cierra sin decidir qué hacer con la toma. */}
      <dialog ref={dialogo} onCancel={e => e.preventDefault()} aria-label="Grabando con el micrófono" class="m-auto w-[92vw] max-w-sm rounded-xl border border-black bg-panel p-5 text-center text-white backdrop:bg-black/70">
        <p class="text-4xl font-bold tabular-nums">{reloj(segundos ?? 0)}</p>
        <p class="my-3 text-sm text-white/70">Grabando. Usa audífonos para que no se cuele lo que ya suena.</p>
        <div class="flex justify-center gap-2">
          <button type="button" class={`${BOTON} bg-rosa text-fondo`} onClick={() => terminar(true)}>
            <Square aria-hidden="true" size={16} />
            Guardar toma
          </button>
          <button type="button" class={`${BOTON} bg-fondo text-white`} onClick={() => terminar(false)}>
            Descartar
          </button>
        </div>
      </dialog>
    </>
  );
};
