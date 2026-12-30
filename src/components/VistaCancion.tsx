import { useEffect, useMemo, useRef } from 'preact/hooks';
import { tira, unidadDe, inicioDeUnidad } from '../lib/cancion';
import { audibles, type Pista, type Proyecto } from '../lib/proyecto';
import { buscar, canalesDePista } from '../stores/estudio';

// En píxeles: cada compás (o segundo) y la columna fija de nombres.
const ANCHO = 32;
const NOMBRES = 80;
const PICOS = 8;

interface Props {
  proyecto: Proyecto;
  // Segundo por el que va la canción.
  cabeza: number;
  // segundo: el de la canción en el punto tocado.
  alAbrir: (pista: Pista, segundo: number) => void;
}

export const VistaCancion = ({ proyecto, cabeza, alAbrir }: Props) => {
  const unidad = unidadDe(proyecto.bpm);
  const pistas = proyecto.pistas.map(pista => ({ pista, audio: canalesDePista(pista.id) }));
  const fin = Math.max(0, ...pistas.map(({ pista, audio }) => (audio ? audio.canales[0]!.length / audio.frecuencia + pista.desfase / 1000 : 0)));
  const total = Math.max(1, Math.ceil(fin / unidad - 1e-6));
  const suenan = new Set(audibles(proyecto.pistas).map(p => p.id));
  const marco = useRef<HTMLDivElement>(null);
  const ultimo = useRef(-1);
  const x = (cabeza / unidad) * ANCHO;
  // Con el dedo en la regla, mover la tira cambiaría el compás bajo él.
  const arrastrando = useRef(false);

  // Que la línea no se pierda de vista.
  useEffect(() => {
    const caja = marco.current;
    if (!caja || arrastrando.current) return;
    if (x < caja.scrollLeft || x > caja.scrollLeft + caja.clientWidth - NOMBRES - 16) caja.scrollLeft = x - 16;
  }, [x]);

  const saltar = (indice: number) => {
    const destino = Math.min(total - 1, Math.max(0, indice));
    // Al arrastrar, solo cuando cambia: cada salto reinicia el sonido.
    if (destino === ultimo.current) return;
    ultimo.current = destino;
    buscar(destino * unidad);
  };
  const apuntar = (e: PointerEvent) => saltar(Math.floor((e.clientX - (e.currentTarget as Element).getBoundingClientRect().left) / ANCHO));
  const actual = Math.round(inicioDeUnidad(cabeza, proyecto.bpm) / unidad);

  if (!pistas.length) return <p class="text-center text-sm text-white/70">Agrega la primera pista en Mezcla.</p>;

  return (
    <div ref={marco} class="overflow-x-auto pb-2" role="group" aria-label="Canción">
      <div class="relative flex w-max flex-col gap-1">
        <div class="flex">
          <span class="sticky left-0 z-20 w-20 shrink-0 bg-fondo" />
          <div
            role="slider"
            tabIndex={0}
            aria-label={proyecto.bpm ? 'Ir a un compás' : 'Ir a un segundo'}
            aria-valuemin={proyecto.bpm ? 1 : 0}
            aria-valuemax={proyecto.bpm ? total : total - 1}
            aria-valuenow={actual + (proyecto.bpm ? 1 : 0)}
            class="flex h-8 cursor-pointer touch-none items-center text-xs text-white/70 select-none"
            onPointerDown={e => {
              e.currentTarget.setPointerCapture(e.pointerId);
              ultimo.current = -1;
              arrastrando.current = true;
              apuntar(e);
            }}
            onLostPointerCapture={() => (arrastrando.current = false)}
            onPointerMove={e => e.currentTarget.hasPointerCapture(e.pointerId) && apuntar(e)}
            onKeyDown={e => {
              const destino = { ArrowLeft: actual - 1, ArrowRight: actual + 1, Home: 0, End: total - 1 }[e.key];
              if (destino === undefined) return;
              e.preventDefault();
              ultimo.current = -1;
              saltar(destino);
            }}
          >
            {Array.from({ length: total }, (_, i) => (
              <span key={i} class="w-8 shrink-0 truncate border-l border-white/20 pl-0.5 tabular-nums">
                {proyecto.bpm ? i + 1 : i % 5 === 0 ? i : ''}
              </span>
            ))}
          </div>
        </div>
        {pistas.map(({ pista, audio }) => (
          <div key={pista.id} class="flex">
            <span class="sticky left-0 z-20 flex h-10 w-20 shrink-0 items-center bg-fondo pr-1 text-xs font-bold" title={pista.nombre}>
              <span class="truncate">{pista.nombre}</span>
            </span>
            <Tira
              audio={audio}
              pista={pista}
              paso={unidad / PICOS}
              total={total * PICOS}
              apagada={!suenan.has(pista.id)}
              alAbrir={pista.secuencia ? x => alAbrir(pista, x === null ? cabeza : inicioDeUnidad((x / ANCHO) * unidad, proyecto.bpm)) : undefined}
            />
          </div>
        ))}
        <div class="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-rosa" style={{ left: `${NOMBRES + x}px` }} aria-hidden="true" />
      </div>
    </div>
  );
};

interface PropsTira {
  audio: ReturnType<typeof canalesDePista>;
  pista: Pista;
  paso: number;
  total: number;
  apagada: boolean;
  // x: píxeles desde el inicio; null si se abrió con el teclado.
  alAbrir?: (x: number | null) => void;
}

const Tira = ({ audio, pista, paso, total, apagada, alAbrir }: PropsTira) => {
  // Un solo trazo: con canciones largas, miles de rectángulos trabarían la pantalla.
  const trazo = useMemo(
    () => (audio ? tira(audio.canales, audio.frecuencia, pista.desfase, paso, total).map((p, i) => `M${i + 0.5} ${20 - Math.max(0.5, p * 19)}v${Math.max(1, p * 38)}`).join('') : ''),
    [audio?.canales[0], pista.desfase, paso, total],
  );
  const dibujo = (
    <svg viewBox={`0 0 ${total} 40`} preserveAspectRatio="none" class="block size-full" aria-hidden="true">
      <path d={trazo} stroke-width="0.8" class="stroke-turquesa" />
    </svg>
  );
  const clase = `h-10 shrink-0 overflow-hidden rounded-md border border-black bg-panel ${apagada ? 'opacity-40' : ''}`;
  const ancho = { width: `${(total / PICOS) * ANCHO}px` };

  return alAbrir ? (
    <button type="button" class={`${clase} cursor-pointer`} style={ancho} aria-label={`Abrir ${pista.nombre}`} title="Abrir" onClick={e => alAbrir(e.detail ? e.clientX - e.currentTarget.getBoundingClientRect().left : null)}>
      {dibujo}
    </button>
  ) : (
    <div class={clase} style={ancho}>
      {dibujo}
    </div>
  );
};
