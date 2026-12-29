import { useStore } from '@nanostores/preact';
import { ArrowLeftFromLine, ArrowRightFromLine, AudioLines, Metronome, Pause, Play, Pointer, Repeat, ScanSearch, Scissors, SlidersHorizontal, Timer, Trash, Upload, Volume2, X } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { reloj } from '../lib/grabacion';
import { bpmDeToques, limitarBpm, SINCRONIA_MAXIMA } from '../lib/pista';
import { $bpm, $cargandoPista, $detectando, $metronomo, $pista, $posicion, $repetir, $sincronia, $sonando, $tramo, $volumenPista, alternarMetronomo, buscar, cambiarBpm, cambiarRepetir, cambiarSincronia, cambiarVolumenPista, cargarPista, detectarBpm, detenerPista, moverTramo, posicionActual, quitarPista, reproducir } from '../stores/pista';
import { BOTON, BOTON_ICONO, VENTANA } from './estilos';
import { Deslizador, Onda } from './Onda';
import { Pestanas } from './Pestanas';

const PESTANAS = [
  { id: 'recorte' as const, nombre: 'Recorte', Icono: Scissors },
  { id: 'ritmo' as const, nombre: 'Ritmo', Icono: Timer },
  { id: 'mezcla' as const, nombre: 'Mezcla', Icono: SlidersHorizontal },
];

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
  const [activa, setActiva] = useState<'recorte' | 'ritmo' | 'mezcla'>('recorte');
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

  const pestana = pista ? activa : 'ritmo';

  const ritmo = (
    <>
      <div class="flex flex-wrap items-center justify-center gap-2">
        <label class="flex items-center gap-2 text-sm font-bold">
          BPM
          <input
            type="number"
            inputMode="decimal"
            step="any"
            name="bpm"
            autoComplete="off"
            class="min-h-10 w-24 rounded-md border border-black bg-tecla-clara px-2 text-base text-fondo tabular-nums"
            placeholder="120"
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
        <button type="button" class={`${BOTON_ICONO} bg-tecla-clara font-bold text-fondo`} aria-label="Reducir BPM a la mitad" title="Mitad" disabled={!bpm} onClick={() => cambiarBpm(limitarBpm(bpm! / 2))}>÷2</button>
        <button type="button" class={`${BOTON_ICONO} bg-tecla-clara font-bold text-fondo`} aria-label="Duplicar BPM" title="Doble" disabled={!bpm} onClick={() => cambiarBpm(limitarBpm(bpm! * 2))}>x2</button>
        <button type="button" class={`${BOTON_ICONO} ${metronomo ? 'bg-turquesa' : 'bg-tecla-clara'} text-fondo`} aria-label="Metrónomo" title="Metrónomo" aria-pressed={metronomo} disabled={!bpm} onClick={alternarMetronomo}>
          <Metronome aria-hidden="true" size={20} />
        </button>
      </div>
      <div class="flex flex-wrap justify-center gap-2">
        <button type="button" class={`${BOTON} bg-rosa text-fondo`} title="Toca al ritmo de la canción" onPointerDown={marcar} onClick={e => e.detail === 0 && marcar()}>
          <Pointer aria-hidden="true" size={18} />
          Marcar
        </button>
        {pista && (
          <button type="button" class={`${BOTON} bg-ambar text-fondo`} disabled={detectando} onClick={() => detectarBpm()}>
            <ScanSearch aria-hidden="true" size={18} />
            {detectando ? 'Detectando…' : 'Detectar'}
          </button>
        )}
      </div>
    </>
  );

  return (
    <>
      <button type="button" class={`${BOTON_ICONO} ${pista ? 'bg-azul' : 'bg-tecla-clara'} text-fondo`} aria-label="Pista base" title="Pista base" aria-haspopup="dialog" onClick={() => panel.current!.showModal()}>
        <AudioLines aria-hidden="true" size={20} />
      </button>
      <dialog ref={panel} aria-label="Pista base" class={VENTANA}>
        <div class="flex flex-col gap-2">
          <div class="flex items-center gap-2">
            <label class={`${BOTON} bg-ambar text-fondo focus-within:outline-2 focus-within:outline-white`} title="Cargar MP3, MP4 o WAV">
              <Upload aria-hidden="true" size={18} />
              <span class={pista ? 'sr-only' : ''}>Cargar canción</span>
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
              {cargando ? 'Cargando…' : pista ? `${pista.nombre} (${reloj(pista.buffer.duration)})` : ''}
            </p>
            <button type="button" class={`${BOTON_ICONO} bg-tecla-clara text-fondo`} aria-label="Cerrar" title="Cerrar" onClick={() => panel.current!.close()}>
              <X aria-hidden="true" size={20} />
            </button>
          </div>
          {pista && <Onda onda={pista.onda} duracion={pista.buffer.duration} tramo={tramo} marca={cabeza} etiqueta="Posición de reproducción" alBorde={moverTramo} alMarca={buscar} />}
          {pista ? (
            <Pestanas etiqueta="Ajustes de la pista" pestanas={PESTANAS} activa={pestana} alCambiar={setActiva}>
              {pestana === 'recorte' && (
                <>
                  <Deslizador etiqueta="Inicio (primer tiempo)" Icono={ArrowRightFromLine} valor={tramo.inicio} maximo={pista.buffer.duration} paso={0.01} alCambiar={v => moverTramo('inicio', v)} />
                  <Deslizador etiqueta="Final" Icono={ArrowLeftFromLine} valor={tramo.fin} maximo={pista.buffer.duration} alCambiar={v => moverTramo('fin', v)} />
                  <div class="flex justify-center gap-2">
                    <button type="button" class={`${BOTON} ${repetir ? 'bg-turquesa' : 'bg-tecla-clara'} text-fondo`} aria-pressed={repetir} onClick={() => cambiarRepetir(!repetir)}>
                      <Repeat aria-hidden="true" size={18} />
                      Repetir
                    </button>
                    <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} onClick={quitarPista}>
                      <Trash aria-hidden="true" size={18} />
                      Quitar pista
                    </button>
                  </div>
                </>
              )}
              {pestana === 'ritmo' && ritmo}
              {pestana === 'mezcla' && (
                <>
                  <Deslizador etiqueta="Volumen de la pista" Icono={Volume2} valor={volumen} maximo={100} paso={1} unidad="%" alCambiar={cambiarVolumenPista} />
                  <Deslizador etiqueta="Sincronía" valor={sincronia} maximo={SINCRONIA_MAXIMA} paso={5} unidad="ms" alCambiar={cambiarSincronia} />
                </>
              )}
            </Pestanas>
          ) : (
            ritmo
          )}
          {(pista || bpm) && (
            <button type="button" class={`${BOTON} w-full bg-turquesa text-fondo`} aria-label={sonando ? 'Pausar' : 'Escuchar'} title={sonando ? 'Pausar' : 'Escuchar'} onClick={sonando ? detenerPista : reproducir}>
              {sonando ? <Pause aria-hidden="true" size={20} /> : <Play aria-hidden="true" size={20} />}
            </button>
          )}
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
  return (
    <>
      {pista && (
        <button
          type="button"
          class={`${BOTON_ICONO} bg-turquesa text-fondo`}
          aria-label={sonando ? 'Pausar pista' : 'Reproducir pista'}
          onClick={e => {
            (sonando ? detenerPista : reproducir)();
            e.currentTarget.blur();
          }}
        >
          {sonando ? <Pause aria-hidden="true" size={20} /> : <Play aria-hidden="true" size={20} />}
        </button>
      )}
      {bpm && (
        <button
          type="button"
          class={`${BOTON_ICONO} ${metronomo ? 'bg-ambar' : 'bg-tecla-clara'} text-fondo`}
          aria-label="Metrónomo"
          aria-pressed={metronomo}
          onClick={e => {
            alternarMetronomo();
            e.currentTarget.blur();
          }}
        >
          <Metronome aria-hidden="true" size={20} />
        </button>
      )}
    </>
  );
};
