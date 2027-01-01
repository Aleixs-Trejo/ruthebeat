import { useStore } from '@nanostores/preact';
import { Repeat } from 'lucide-preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { tira, tramoDe, unidades } from '../lib/cancion';
import { audibles, type Pista, type Proyecto } from '../lib/proyecto';
import { LARGO_NOMBRE, ponerParte, quitarParte } from '../lib/secciones';
import { $seccion, buscar, cambiarProyecto, canalesDePista, fijarSeccion } from '../stores/estudio';
import { BOTON } from './estilos';

// En píxeles: un compás de 4/4 (o un segundo), cada pico y la columna fija de nombres.
const ANCHO = 32;
const NOMBRES = 80;
const PICO = 4;

interface Props {
  proyecto: Proyecto;
  // Segundo por el que va la canción.
  cabeza: number;
  // segundo: el de la canción en el punto tocado.
  alAbrir: (pista: Pista, segundo: number) => void;
}

export const VistaCancion = ({ proyecto, cabeza, alAbrir }: Props) => {
  const pistas = proyecto.pistas.map(pista => ({ pista, audio: canalesDePista(pista.id) }));
  const fin = Math.max(0, ...pistas.map(({ pista, audio }) => (audio ? audio.canales[0]!.length / audio.frecuencia + pista.desfase / 1000 : 0)));
  const barras = unidades(proyecto.compas, proyecto.bpm, fin);
  const total = barras.length;
  // El ancho es proporcional al tiempo: un compás corto ocupa menos.
  const porSegundo = proyecto.bpm ? (ANCHO * proyecto.bpm) / 240 : ANCHO;
  const largo = barras.at(-1)!.fin * porSegundo;
  const barraEn = (segundo: number) => Math.max(0, barras.findLastIndex(b => b.inicio <= segundo + 1e-6));
  const suenan = new Set(audibles(proyecto.pistas).map(p => p.id));
  const marco = useRef<HTMLDivElement>(null);
  const ultimo = useRef(-1);
  const x = cabeza * porSegundo;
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
    buscar(barras[destino]!.inicio);
  };
  const apuntar = (e: PointerEvent) => saltar(barraEn((e.clientX - (e.currentTarget as Element).getBoundingClientRect().left) / porSegundo));
  const actual = barraEn(cabeza);

  const seccion = useStore($seccion);
  // Con el botón, arrastrar marca sin Ctrl (en el teléfono no hay teclas).
  const [modo, setModo] = useState(false);
  // Compases que se están marcando; se aplican al soltar para no reiniciar el sonido a cada paso.
  const [marca, setMarca] = useState<[number, number] | null>(null);
  const tramo = marca ? tramoDe(barras, ...marca) : seccion;
  // Las partes con nombre van por compás: sin BPM no hay compases.
  const partes = proyecto.bpm ? (proyecto.partes ?? []).filter(p => p.desde < total) : [];
  const desde = seccion ? barraEn(seccion.inicio) : 0;
  const hasta = seccion ? barraEn(seccion.fin - 0.01) : 0;
  const tramoParte = (p: { desde: number; hasta: number }) => tramoDe(barras, p.desde, Math.min(total - 1, p.hasta));
  const marcada = seccion ? partes.find(p => p.desde === desde && Math.min(total - 1, p.hasta) === hasta) : undefined;
  const [nombre, setNombre] = useState('');
  const barraDe = (e: PointerEvent) => barraEn((e.clientX - (e.currentTarget as Element).getBoundingClientRect().left) / porSegundo);
  const soltar = () => {
    arrastrando.current = false;
    if (!marca) return;
    fijarSeccion(tramoDe(barras, ...marca));
    setMarca(null);
  };

  if (!pistas.length) return <p class="text-center text-sm text-white/70">Agrega la primera pista en Mezcla.</p>;

  return (
    <div class="flex flex-col gap-2">
      <div class="flex flex-wrap items-center gap-2 text-xs text-white/70">
        <button
          type="button"
          class={`${BOTON} ${modo || seccion ? 'bg-ambar text-fondo' : 'bg-panel text-white'}`}
          aria-pressed={modo || !!seccion}
          onClick={() => {
            setModo(!modo && !seccion);
            if (seccion) fijarSeccion(null);
          }}
        >
          <Repeat aria-hidden="true" size={16} />
          Sección
        </button>
        <span>{modo && !seccion ? 'Arrastra sobre la regla para marcar el tramo.' : seccion ? 'Se repite el tramo marcado.' : ''}</span>
        {!modo && !seccion && <span class="hidden sm:inline">Ctrl + arrastrar sobre la regla para repetir un tramo.</span>}
        {seccion && proyecto.bpm && !marcada && (
          <form
            class="flex items-center gap-2"
            onSubmit={e => {
              e.preventDefault();
              if (!nombre.trim()) return;
              cambiarProyecto({ partes: ponerParte(proyecto.partes ?? [], { desde, hasta, nombre }) });
              setNombre('');
            }}
          >
            <input
              value={nombre}
              onInput={e => setNombre(e.currentTarget.value)}
              maxLength={LARGO_NOMBRE}
              aria-label="Nombre de la sección"
              placeholder="Intro, Verso, Coro"
              class="w-36 rounded-md border border-black bg-panel px-2 py-2 text-sm text-white"
            />
            <button type="submit" class={`${BOTON} bg-turquesa text-fondo`} disabled={!nombre.trim()}>
              Nombrar
            </button>
          </form>
        )}
        {marcada && (
          <button type="button" class={`${BOTON} bg-panel text-white`} onClick={() => cambiarProyecto({ partes: quitarParte(proyecto.partes ?? [], marcada.desde) })}>
            Quitar «{marcada.nombre}»
          </button>
        )}
      </div>
      <div ref={marco} class="overflow-x-auto pb-2" role="group" aria-label="Canción">
        <div class="relative flex w-max flex-col gap-1">
          {partes.length > 0 && (
            <div class="flex">
              <span class="sticky left-0 z-20 w-20 shrink-0 bg-fondo" />
              <div class="relative h-7" style={{ width: `${largo}px` }}>
                {partes.map(p => {
                  const t = tramoParte(p);
                  return (
                    <button
                      key={p.desde}
                      type="button"
                      class={`absolute inset-y-0 cursor-pointer truncate rounded-md border border-black px-1 text-xs font-bold ${marcada === p ? 'bg-ambar text-fondo' : 'bg-azul text-fondo'}`}
                      style={{ left: `${t.inicio * porSegundo}px`, width: `${(t.fin - t.inicio) * porSegundo}px` }}
                      aria-pressed={marcada === p}
                      title={`Repetir ${p.nombre}`}
                      onClick={() => fijarSeccion(marcada === p ? null : t)}
                    >
                      {p.nombre}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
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
                if (!modo && !e.ctrlKey && !e.metaKey) return apuntar(e);
                const i = barraDe(e);
                setMarca([i, i]);
              }}
              onLostPointerCapture={soltar}
              onPointerMove={e => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                if (!marca) return apuntar(e);
                const i = barraDe(e);
                if (i !== marca[1]) setMarca([marca[0], i]);
              }}
              onKeyDown={e => {
                const destino = { ArrowLeft: actual - 1, ArrowRight: actual + 1, Home: 0, End: total - 1 }[e.key];
                if (destino === undefined) return;
                e.preventDefault();
                if (e.shiftKey) {
                  const hasta = Math.min(total - 1, Math.max(0, destino));
                  // Se estira desde la sección que haya, o desde el compás actual.
                  const a = seccion ? Math.min(barraEn(seccion.inicio), hasta) : actual;
                  return fijarSeccion(tramoDe(barras, a, hasta));
                }
                ultimo.current = -1;
                saltar(destino);
              }}
            >
              {barras.map((b, i) => (
                <span key={i} class="flex h-full shrink-0 flex-col justify-center border-l border-white/20 pl-0.5 leading-tight whitespace-nowrap tabular-nums" style={{ width: `${(b.fin - b.inicio) * porSegundo}px` }}>
                  {proyecto.bpm ? i + 1 : i % 5 === 0 ? i : ''}
                  {/* El compás se escribe donde cambia. */}
                  {b.compas && b.compas !== (barras[i - 1]?.compas ?? '4/4') && <span class="text-[0.6rem] text-turquesa">{b.compas}</span>}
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
                paso={PICO / porSegundo}
                total={Math.round(largo / PICO)}
                apagada={!suenan.has(pista.id)}
                alAbrir={pista.secuencia ? x => alAbrir(pista, x === null ? cabeza : barras[barraEn(x / porSegundo)]!.inicio) : undefined}
              />
            </div>
          ))}
          {tramo && (
            <div class="pointer-events-none absolute inset-y-0 z-10 border-x-2 border-ambar bg-ambar/20" style={{ left: `${NOMBRES + tramo.inicio * porSegundo}px`, width: `${(tramo.fin - tramo.inicio) * porSegundo}px` }} aria-hidden="true" />
          )}
          <div class="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-rosa" style={{ left: `${NOMBRES + x}px` }} aria-hidden="true" />
        </div>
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
  const ancho = { width: `${total * PICO}px` };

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
