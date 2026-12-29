import { useStore } from '@nanostores/preact';
import { BLANCAS, TECLAS_PIANO } from '../lib/piano';
import { $pulsadas, levantar, pulsar } from '../stores/teclado';

const COLOR_OCTAVA = ['bg-turquesa', 'bg-azul', 'bg-rosa', 'bg-ambar', 'bg-turquesa', 'bg-azul', 'bg-rosa', 'bg-ambar', 'bg-turquesa'];
const TECLA = 'absolute flex select-none flex-col items-center justify-end border border-black pb-1 font-bold';
const BLANCA = `${TECLA} inset-y-0 rounded-b-sm bg-tecla-clara text-fondo transition-shadow duration-100 data-[activa]:shadow-hundida`;
const NEGRA = `${TECLA} top-0 z-1 h-3/5 rounded-b-sm bg-tecla-oscura transition-shadow duration-100 data-[activa]:shadow-hundida after:pointer-events-none after:absolute after:inset-0 after:scale-50 after:bg-radial after:from-white after:to-transparent after:to-35% after:opacity-0 after:transition after:duration-100 data-[activa]:after:scale-100 data-[activa]:after:opacity-100`;

const midiEn = (x: number, y: number) => {
  const midi = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-midi]')?.dataset.midi;
  return midi ? Number(midi) : null;
};

export const Teclas = ({ inicio, visibles }: { inicio: number; visibles: number }) => {
  const pulsadas = useStore($pulsadas);
  const dedos = (e: PointerEvent) => `p${e.pointerId}`;

  const seguir = (e: PointerEvent) => {
    const midi = midiEn(e.clientX, e.clientY);
    if (midi === null) levantar(dedos(e));
    else pulsar(dedos(e), midi);
  };
  const terminar = (e: PointerEvent) => levantar(dedos(e));

  return (
    <div
      class="relative min-h-0 flex-1 touch-none overflow-hidden"
      onContextMenu={e => e.preventDefault()}
      onPointerDown={e => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        seguir(e);
      }}
      onPointerMove={e => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) seguir(e);
      }}
      onPointerUp={terminar}
      onPointerCancel={terminar}
      onLostPointerCapture={terminar}
    >
      <div class="absolute inset-y-0 left-0" style={{ width: `${(BLANCAS / visibles) * 100}%`, transform: `translateX(${(-inicio / BLANCAS) * 100}%)` }}>
        {TECLAS_PIANO.map(t => (
          <button
            key={t.midi}
            type="button"
            // Se toca con las letras; 88 paradas de tabulación estorbarían.
            tabIndex={-1}
            aria-label={t.nombre}
            data-midi={t.midi}
            data-activa={pulsadas.includes(t.midi) || undefined}
            class={`${t.negra ? NEGRA : BLANCA} cursor-pointer`}
            style={{ left: `${((t.blancasAntes - (t.negra ? 0.3 : 0)) / BLANCAS) * 100}%`, width: `${((t.negra ? 0.6 : 1) / BLANCAS) * 100}%` }}
            // Activación sin puntero (lector de pantalla): una nota corta.
            onClick={e => {
              if (e.detail) return;
              pulsar('clic', t.midi);
              setTimeout(() => levantar('clic'), 250);
            }}
          >
            {!t.negra && <span class={`rounded-sm px-0.5 text-[0.65rem] text-fondo ${COLOR_OCTAVA[t.octava]}`}>{t.nombre}</span>}
          </button>
        ))}
      </div>
    </div>
  );
};
