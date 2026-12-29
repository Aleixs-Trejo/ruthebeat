import { useStore } from '@nanostores/preact';
import { Download, Drum, Pause, Piano, Play, Upload } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { reloj } from '../lib/grabacion';
import { limitarBpm } from '../lib/pista';
import { PISTAS_MAXIMAS, type Proyecto } from '../lib/proyecto';
import { $mezcla, $ocupado, $ondas, $posicion, $sonando, buscar, cambiarProyecto, cargarArchivo, detener, exportar, posicionActual, reproducir } from '../stores/estudio';
import { BOTON, BOTON_ICONO } from './estilos';
import { FilaPista } from './FilaPista';
import { Onda } from './Onda';

const base = import.meta.env.BASE_URL;

export const VistaProyecto = ({ proyecto }: { proyecto: Proyecto }) => {
  const mezcla = useStore($mezcla);
  const ondas = useStore($ondas);
  const posicion = useStore($posicion);
  const sonando = useStore($sonando);
  const ocupado = useStore($ocupado);
  const [viva, setViva] = useState(0);
  // Lo que se está escribiendo; null cuando el campo no tiene el foco.
  const [bpm, setBpm] = useState<string | null>(null);
  const archivo = useRef<HTMLInputElement>(null);
  const llena = proyecto.pistas.length >= PISTAS_MAXIMAS;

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

  const duracion = mezcla?.buffer.duration ?? 0;
  const cabeza = Math.min(duracion, sonando ? viva : posicion);
  const grabar = (ruta: string, Icono: typeof Piano, nombre: string) =>
    llena ? null : (
      <a href={`${base}${ruta}/?proyecto=${proyecto.id}`} class={`${BOTON} bg-ambar text-fondo`} onClick={detener}>
        <Icono aria-hidden="true" size={18} />
        {nombre}
      </a>
    );

  return (
    <div class="flex flex-col gap-3">
      <div class="flex flex-wrap gap-2">
        <input
          type="text"
          aria-label="Nombre del proyecto"
          maxLength={60}
          autoComplete="off"
          class="min-h-10 min-w-0 flex-1 rounded-md border border-black bg-tecla-clara px-2 text-base font-bold text-fondo"
          value={proyecto.nombre}
          onBlur={e => {
            const nombre = e.currentTarget.value.trim();
            if (!nombre) e.currentTarget.value = proyecto.nombre;
            else if (nombre !== proyecto.nombre) void cambiarProyecto({ nombre });
          }}
        />
        <label class="flex items-center gap-1 text-sm font-bold">
          BPM
          <input
            type="number"
            inputMode="decimal"
            step="any"
            autoComplete="off"
            placeholder="120"
            class="min-h-10 w-20 rounded-md border border-black bg-tecla-clara px-2 text-base text-fondo tabular-nums"
            value={bpm ?? proyecto.bpm ?? ''}
            onFocus={e => setBpm(e.currentTarget.value)}
            onInput={e => setBpm(e.currentTarget.value)}
            onBlur={() => {
              void cambiarProyecto({ bpm: limitarBpm(Number(bpm)) });
              setBpm(null);
            }}
            onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
          />
        </label>
      </div>

      {mezcla && (
        <div class="flex items-center gap-2">
          <button type="button" class={`${BOTON_ICONO} bg-turquesa text-fondo`} aria-label={sonando ? 'Pausar' : 'Reproducir'} title={sonando ? 'Pausar' : 'Reproducir'} onClick={() => (sonando ? detener() : reproducir())}>
            {sonando ? <Pause aria-hidden="true" size={20} /> : <Play aria-hidden="true" size={20} />}
          </button>
          <div class="min-w-0 flex-1">
            <Onda onda={mezcla.onda} duracion={duracion} marca={cabeza} etiqueta="Posición de reproducción" alMarca={buscar} />
          </div>
          <span class="w-10 shrink-0 text-right text-sm tabular-nums">{reloj(cabeza)}</span>
        </div>
      )}

      {proyecto.pistas.length === 0 && <p class="text-center text-sm text-white/70">Agrega la primera pista.</p>}
      <ul class="flex flex-col gap-2">
        {proyecto.pistas.map(pista => (
          <FilaPista key={pista.id} pista={pista} onda={ondas[pista.id] ?? []} bpm={proyecto.bpm} ocupado={ocupado} />
        ))}
      </ul>

      <div role="group" aria-label="Nueva pista" class="flex flex-wrap items-center justify-center gap-2">
        {grabar('keyboard', Piano, 'Teclado')}
        {grabar('drums', Drum, 'Batería')}
        {!llena && (
          <>
            <button type="button" class={`${BOTON} bg-ambar text-fondo`} disabled={ocupado} onClick={() => archivo.current!.click()}>
              <Upload aria-hidden="true" size={18} />
              Archivo
            </button>
            <input
              ref={archivo}
              type="file"
              accept="audio/*,video/mp4"
              class="hidden"
              onChange={e => {
                const elegido = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (elegido) void cargarArchivo(elegido);
              }}
            />
          </>
        )}
        {llena && <p class="text-sm text-white/70">El proyecto llegó a {PISTAS_MAXIMAS} pistas.</p>}
      </div>

      <div role="group" aria-label="Exportar" class="flex flex-wrap justify-center gap-2 border-t border-black pt-3">
        {(['mp3', 'wav'] as const).map(f => (
          <button key={f} type="button" class={`${BOTON} bg-rosa text-fondo`} disabled={!mezcla || ocupado} onClick={() => exportar(f)}>
            <Download aria-hidden="true" size={18} />
            {f.toUpperCase()}
          </button>
        ))}
      </div>
      <p aria-live="polite" class={ocupado ? 'text-center text-sm text-ambar' : 'sr-only'}>{ocupado ? 'Preparando…' : ''}</p>
    </div>
  );
};
