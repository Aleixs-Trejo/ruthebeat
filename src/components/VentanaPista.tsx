import { useStore } from '@nanostores/preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { reloj } from '../lib/grabacion';
import { bpmDeToques, limitarBpm, SINCRONIA_MAXIMA } from '../lib/pista';
import { $bpm, $cargandoPista, $detectando, $metronomo, $pista, $posicion, $repetir, $sincronia, $sonando, $tramo, $volumenPista, alternarMetronomo, buscar, cambiarBpm, cambiarRepetir, cambiarSincronia, cambiarVolumenPista, cargarPista, detectarBpm, detenerPista, moverTramo, posicionActual, quitarPista, reproducir } from '../stores/pista';
import { Deslizador, Onda } from './Onda';

const BOTON = 'cursor-pointer rounded-md border border-black px-3 py-2 text-sm font-bold text-fondo';

export const BotonPista = () => {
  const panel = useRef<HTMLDialogElement>(null);
  const pista = useStore($pista);
  const cargando = useStore($cargandoPista);
  const bpm = useStore($bpm);
  const detectando = useStore($detectando);
  const posicion = useStore($posicion);
  const [viva, setViva] = useState(0);
  const repetir = useStore($repetir);
  const tramo = useStore($tramo);
  const volumen = useStore($volumenPista);
  const sincronia = useStore($sincronia);
  const sonando = useStore($sonando);
  const metronomo = useStore($metronomo);
  const toques = useRef<number[]>([]);
  // Lo que se está escribiendo; null cuando el campo no tiene el foco.
  const [texto, setTexto] = useState<string | null>(null);

  useEffect(() => {
    if (!sonando) return;
    let cuadro = 0;
    const avanzar = () => {
      setViva(posicionActual());
      cuadro = requestAnimationFrame(avanzar);
    };
    avanzar();
    return () => cancelAnimationFrame(cuadro);
  }, [sonando]);
  const cabeza = Math.min(tramo.fin, Math.max(tramo.inicio, sonando ? viva : posicion));

  const marcar = () => {
    toques.current = [...toques.current.slice(-8), performance.now()];
    const calculado = bpmDeToques(toques.current);
    if (calculado) cambiarBpm(calculado);
  };

  return (
    <>
      <button type="button" class={`${BOTON} shrink-0 ${pista ? 'bg-azul' : 'bg-tecla-clara'}`} aria-haspopup="dialog" onClick={() => panel.current!.showModal()}>
        Pista
      </button>
      <dialog ref={panel} aria-label="Pista base" class="m-auto max-h-[96dvh] w-[96vw] max-w-xl overflow-y-auto rounded-xl border border-black bg-panel p-2 text-white backdrop:bg-black/60">
        <div class="flex flex-col gap-2">
          <div class="flex items-center gap-2">
            <label class={`${BOTON} shrink-0 bg-ambar focus-within:outline-2 focus-within:outline-white`}>
              {pista ? 'Cambiar' : 'Cargar MP3, MP4 o WAV'}
              <input
                type="file"
                class="sr-only"
                accept="audio/*,video/mp4,.mp3,.mp4,.m4a,.wav"
                disabled={cargando}
                onChange={e => {
                  const archivo = e.currentTarget.files?.[0];
                  if (archivo) cargarPista(archivo);
                  // Permite volver a elegir el mismo archivo.
                  e.currentTarget.value = '';
                }}
              />
            </label>
            <p aria-live="polite" class="min-w-0 flex-1 truncate text-sm">
              {cargando ? 'Cargando...' : pista ? `${pista.nombre} (${reloj(pista.buffer.duration)})` : 'Sin pista'}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <label class="flex items-center gap-2 text-sm">
              BPM
              <input
                type="number"
                inputMode="decimal"
                step="any"
                class="w-24 rounded-md border border-black bg-tecla-clara px-2 py-1 text-base text-fondo"
                placeholder="--"
                value={texto ?? bpm ?? ''}
                onFocus={e => setTexto(e.currentTarget.value)}
                onInput={e => setTexto(e.currentTarget.value)}
                onBlur={() => {
                  cambiarBpm(limitarBpm(Number(texto)));
                  setTexto(null);
                }}
                onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
              />
            </label>
            <button type="button" class={`${BOTON} bg-rosa`} onPointerDown={marcar} onClick={e => e.detail === 0 && marcar()}>
              Marcar ritmo
            </button>
            {pista && (
              <button type="button" class={`${BOTON} bg-ambar disabled:opacity-50`} disabled={detectando} onClick={() => detectarBpm()}>
                {detectando ? 'Detectando...' : 'Detectar'}
              </button>
            )}
            {/* La detección a veces da el doble o la mitad. */}
            {[['x2', 2], ['÷2', 0.5]].map(([texto, factor]) => (
              <button key={texto} type="button" class={`${BOTON} bg-tecla-clara disabled:opacity-50`} aria-label={factor === 2 ? 'Duplicar BPM' : 'Reducir BPM a la mitad'} disabled={!bpm} onClick={() => cambiarBpm(limitarBpm(bpm! * (factor as number)))}>
                {texto}
              </button>
            ))}
            <button type="button" class={`${BOTON} ml-auto ${metronomo ? 'bg-turquesa' : 'bg-tecla-clara'} disabled:opacity-50`} aria-pressed={metronomo} disabled={!bpm} onClick={alternarMetronomo}>
              Metrónomo
            </button>
          </div>
          {pista && (
            <>
              <Onda onda={pista.onda} duracion={pista.buffer.duration} tramo={tramo} marca={cabeza} etiqueta="Posición de reproducción" alBorde={moverTramo} alMarca={buscar} />
              <Deslizador etiqueta="Inicio" valor={tramo.inicio} maximo={pista.buffer.duration} paso={0.01} alCambiar={v => moverTramo('inicio', v)} />
              <Deslizador etiqueta="Final" valor={tramo.fin} maximo={pista.buffer.duration} alCambiar={v => moverTramo('fin', v)} />
              <p class="text-center text-sm">El inicio marca el primer tiempo.</p>
              <label class="flex items-center gap-2 text-sm">
                <input type="checkbox" class="accent-ambar" checked={repetir} onChange={e => cambiarRepetir(e.currentTarget.checked)} />
                Repetir el tramo
              </label>
              <Deslizador etiqueta="Volumen" valor={volumen} maximo={100} paso={1} unidad="%" alCambiar={cambiarVolumenPista} />
              <Deslizador etiqueta="Sincronía" valor={sincronia} maximo={SINCRONIA_MAXIMA} paso={5} unidad="ms" alCambiar={cambiarSincronia} />
            </>
          )}
          <div class="flex gap-2">
            <button type="button" class={`${BOTON} flex-1 bg-turquesa disabled:opacity-50`} disabled={!pista && !bpm} onClick={sonando ? detenerPista : reproducir}>
              {sonando ? 'Pausar' : 'Escuchar'}
            </button>
            {pista && (
              <button type="button" class={`${BOTON} flex-1 bg-tecla-clara`} onClick={quitarPista}>Quitar pista</button>
            )}
            <button type="button" class={`${BOTON} flex-1 bg-rosa`} onClick={() => panel.current!.close()}>Cerrar</button>
          </div>
        </div>
      </dialog>
    </>
  );
};

export const BotonesTransporte = () => {
  const pista = useStore($pista);
  const sonando = useStore($sonando);
  const bpm = useStore($bpm);
  const metronomo = useStore($metronomo);
  const clase = 'flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md border border-black text-fondo';

  return (
    <>
      {pista && (
        <button
          type="button"
          class={`${clase} bg-turquesa`}
          aria-label={sonando ? 'Pausar pista' : 'Reproducir pista'}
          onClick={e => {
            (sonando ? detenerPista : reproducir)();
            e.currentTarget.blur();
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" class="size-4 fill-current">
            {sonando ? <path d="M4 3h3v10H4zM9 3h3v10H9z" /> : <path d="M4 2l10 6-10 6z" />}
          </svg>
        </button>
      )}
      {bpm && (
        <button
          type="button"
          class={`${clase} ${metronomo ? 'bg-ambar' : 'bg-tecla-clara'}`}
          aria-label="Metrónomo"
          aria-pressed={metronomo}
          onClick={e => {
            alternarMetronomo();
            e.currentTarget.blur();
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" class="size-5 fill-none stroke-current stroke-[1.5]">
            <path d="M5 2h6l2 12H3zM8 10l4-6M4 10h8" />
          </svg>
        </button>
      )}
    </>
  );
};
