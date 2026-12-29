import { useStore } from '@nanostores/preact';
import { Drum, Grid3x3 } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { etiquetaTecla, fuerzaPorDistancia, KITS, PIEZAS, piezaPorTecla, type IdPieza, type Teclas } from '../lib/bateria';
import { $cargandoKit, $golpe, $kit, $teclas, $vista, alternarVista, cambiarKit, cargarBateria, golpear } from '../stores/bateria';
import { cargarSonido } from '../stores/teclado';
import { BarraComun, tecladoOcupado } from './BarraComun';
import { ConfigTeclas } from './ConfigTeclas';
import { DibujoBateria } from './DibujoBateria';
import { BOTON_ICONO } from './estilos';

const pieza = (id: IdPieza) => PIEZAS.find(p => p.id === id)!;

// Qué tan lejos del centro se tocó: 0 en el centro, 1 en el borde.
const distancia = (e: PointerEvent, elemento: Element) => {
  const caja = elemento.getBoundingClientRect();
  return Math.hypot((e.clientX - caja.left) / (caja.width / 2) - 1, (e.clientY - caja.top) / (caja.height / 2) - 1);
};

// Lo que convierte un elemento en una pieza tocable.
const crearZona = (teclas: Teclas) => (id: IdPieza) => ({
  role: 'button',
  tabIndex: 0,
  'aria-label': `${pieza(id).nombre} (tecla ${etiquetaTecla(teclas[id])})`,
  class: 'cursor-pointer',
  onPointerDown: (e: PointerEvent) => {
    e.preventDefault();
    const parche = (e.currentTarget as Element).querySelector(`[data-pieza="${id}"]`) ?? (e.currentTarget as Element);
    golpear(pieza(id), fuerzaPorDistancia(distancia(e, parche)));
  },
  onKeyDown: (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.repeat) return;
    golpear(pieza(id));
  },
});

export type Zona = ReturnType<typeof crearZona>;

const COLORES: Partial<Record<IdPieza, string>> = {
  bombo: 'bg-rosa', caja: 'bg-turquesa', aro: 'bg-turquesa', tom1: 'bg-azul', tom2: 'bg-azul', 'tom-piso': 'bg-azul',
  cencerro: 'bg-tecla-clara', pandereta: 'bg-tecla-clara',
};

const Pads = ({ teclas }: { teclas: Teclas }) => (
  <div class="grid size-full grid-cols-5 grid-rows-3 gap-2 portrait:grid-cols-3 portrait:grid-rows-5">
    {PIEZAS.map(({ id, nombre }) => (
      <button
        key={id}
        type="button"
        data-pieza={id}
        class={`flex min-h-0 touch-none flex-col items-center justify-center rounded-xl border border-black text-sm font-bold text-fondo select-none ${COLORES[id] ?? 'bg-ambar'} ${id === 'bombo' ? 'col-span-2 portrait:col-span-2' : ''}`}
        onPointerDown={e => golpear(pieza(id), fuerzaPorDistancia(distancia(e, e.currentTarget) * 0.6))}
        // Con teclado (Enter) no hay toque previo.
        onClick={e => e.detail === 0 && golpear(pieza(id))}
      >
        {nombre}
        <kbd class="font-sans text-xs opacity-60">{etiquetaTecla(teclas[id])}</kbd>
      </button>
    ))}
  </div>
);

export default function Bateria({ children }: { children?: ComponentChildren }) {
  const kit = useStore($kit);
  const vista = useStore($vista);
  const cargando = useStore($cargandoKit);
  const teclas = useStore($teclas);
  const escena = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cargarSonido('ruthebeat:efectos:bateria');
    void cargarBateria();

    const alPulsar = (e: KeyboardEvent) => {
      if (tecladoOcupado(e) || (e.target as Element).closest?.('dialog')) return;
      const tocada = piezaPorTecla($teclas.get(), e.code);
      if (!tocada) return;
      e.preventDefault();
      if (!e.repeat) golpear(tocada);
    };
    window.addEventListener('keydown', alPulsar);
    // La pieza golpeada se ilumina un instante.
    const apagar = $golpe.listen(golpe => {
      escena.current
        ?.querySelectorAll(`[data-pieza="${golpe!.id}"]`)
        .forEach(el => el.animate([{ filter: 'brightness(1.9) drop-shadow(0 0 6px #fff)', scale: '0.97' }, { filter: 'none', scale: '1' }], { duration: 220, easing: 'ease-out' }));
    });
    return () => {
      window.removeEventListener('keydown', alPulsar);
      apagar();
    };
  }, []);

  return (
    <>
      <BarraComun volver={children}>
        <select
          aria-label="Kit de batería"
          name="kit"
          class="h-10 min-w-0 flex-1 cursor-pointer rounded-md border border-black bg-turquesa px-2 text-sm font-bold text-fondo md:flex-none portrait:min-w-32"
          value={kit}
          onChange={e => {
            cambiarKit(e.currentTarget.value);
            e.currentTarget.blur();
          }}
        >
          {KITS.map(({ id, nombre }) => (
            <option key={id} value={id}>{nombre}</option>
          ))}
        </select>
        <ConfigTeclas />
        <button type="button" class={`${BOTON_ICONO} bg-rosa text-fondo`} aria-label={vista === 'pads' ? 'Ver batería' : 'Ver pads'} title={vista === 'pads' ? 'Ver batería' : 'Ver pads'} onClick={alternarVista}>
          {vista === 'pads' ? <Drum aria-hidden="true" size={20} /> : <Grid3x3 aria-hidden="true" size={20} />}
        </button>
      </BarraComun>
      <p aria-live="polite" class={cargando ? 'px-2 py-1 text-center text-sm text-ambar' : 'sr-only'}>{cargando ? 'Cargando sonidos…' : ''}</p>
      {vista === 'bateria' && <p class="hidden bg-panel px-2 py-1 text-center text-sm portrait:block sm:portrait:hidden">Gira el teléfono para ver las piezas más grandes.</p>}
      <div
        ref={escena}
        class={`min-h-0 flex-1 touch-none p-2 ${vista === 'bateria' ? 'bg-neutral-800' : ''}`}
      >
        {vista === 'bateria' ? <DibujoBateria zona={crearZona(teclas)} teclas={teclas} /> : <Pads teclas={teclas} />}
      </div>
    </>
  );
}
