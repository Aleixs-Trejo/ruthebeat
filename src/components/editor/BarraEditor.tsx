import { Check, ChevronsRight, Hand, LoaderCircle, LocateFixed, Metronome, Pause, Play, Redo2, Settings2, Undo2, X } from 'lucide-preact';
import { activarAudio } from '../../audio/motor';
import type { Vista } from '../../lib/vista';
import { Atajos } from '../Atajos';
import { BOTON, BOTON_ICONO } from '../estilos';

const VISTAS: { valor: Vista; nombre: string; Icono: typeof Check }[] = [
  { valor: 'saltos', nombre: 'Seguir por saltos', Icono: ChevronsRight },
  { valor: 'continuo', nombre: 'Seguir continuo', Icono: LocateFixed },
  { valor: 'libre', nombre: 'Moverme libre', Icono: Hand },
];

interface Props {
  escuchando: boolean;
  generando: boolean;
  alEscuchar: () => void;
  metronomo: boolean;
  setMetronomo: (valor: boolean) => void;
  vista: Vista;
  setVista: (vista: Vista) => void;
  lugar: number;
  setLugar: (lugar: number) => void;
  hayDeshacer: boolean;
  hayRehacer: boolean;
  alDeshacer: () => void;
  alRehacer: () => void;
  herramientas: boolean;
  setHerramientas: (valor: boolean) => void;
  guardando: boolean;
  alCancelar: () => void;
  alGuardar: () => void;
}

export const BarraEditor = ({ escuchando, generando, alEscuchar, metronomo, setMetronomo, vista, setVista, lugar, setLugar, hayDeshacer, hayRehacer, alDeshacer, alRehacer, herramientas, setHerramientas, guardando, alCancelar, alGuardar }: Props) => {
  const flecha = `${BOTON_ICONO} bg-tecla-clara text-fondo`;

  return (
    <div class="sticky -top-3 z-30 flex justify-between gap-1 bg-panel py-2 sm:gap-2 corto:-top-1 corto:py-1 [@media(min-height:500px)]:-top-6">
      <div class="flex min-w-0 flex-wrap gap-1 py-0.5 sm:gap-2">
        <button type="button" class={`${BOTON} justify-center bg-turquesa text-fondo !px-2.5 sm:!px-3 sm:min-w-36`} title="Barra espaciadora" onClick={alEscuchar}>
          {!escuchando ? <Play aria-hidden="true" size={18} /> : generando ? <LoaderCircle aria-hidden="true" size={18} class="animate-spin motion-reduce:animate-none" /> : <Pause aria-hidden="true" size={18} />}
          <span class="sr-only sm:not-sr-only">{!escuchando ? 'Escuchar' : generando ? 'Generando…' : 'Pausar'}</span>
        </button>
        <button
          type="button"
          class={`${BOTON_ICONO} ${metronomo ? 'bg-turquesa text-fondo' : 'bg-fondo text-white'}`}
          aria-label="Metrónomo"
          title="Metrónomo"
          aria-pressed={metronomo}
          onClick={() => {
            void activarAudio();
            setMetronomo(!metronomo);
          }}
        >
          <Metronome aria-hidden="true" size={18} />
        </button>
        {/* En el teléfono, un solo botón que rota: los tres no entran en la fila. */}
        {(() => {
          const actual = VISTAS.findIndex(v => v.valor === vista);
          const { nombre, Icono } = VISTAS[actual]!;
          return (
            <button type="button" class={`${BOTON_ICONO} bg-turquesa text-fondo sm:hidden`} aria-label={`${nombre}. Cambiar vista`} title={nombre} onClick={() => setVista(VISTAS[(actual + 1) % VISTAS.length]!.valor)}>
              <Icono aria-hidden="true" size={18} />
            </button>
          );
        })()}
        <div role="group" aria-label="Vista al escuchar" class="hidden gap-0.5 sm:flex">
          {VISTAS.map(({ valor, nombre, Icono }) => (
            <button key={nombre} type="button" class={`${BOTON_ICONO} ${vista === valor ? 'bg-turquesa text-fondo' : 'bg-fondo text-white'}`} aria-label={nombre} title={nombre} aria-pressed={vista === valor} onClick={() => setVista(valor)}>
              <Icono aria-hidden="true" size={18} />
            </button>
          ))}
        </div>
        {vista === 'continuo' && (
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            class="h-10 w-24 cursor-pointer accent-turquesa"
            aria-label="Posición de la línea en la pantalla"
            title="Dónde queda la línea: izquierda, centro o derecha"
            value={lugar}
            onInput={e => setLugar(Number(e.currentTarget.value))}
          />
        )}
        <div class="hidden sm:contents corto:hidden">
          <Atajos />
        </div>
        <button type="button" class={flecha} aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={!hayDeshacer} onClick={alDeshacer}>
          <Undo2 aria-hidden="true" size={18} />
        </button>
        <button type="button" class={flecha} aria-label="Rehacer" title="Rehacer (Ctrl+Y)" disabled={!hayRehacer} onClick={alRehacer}>
          <Redo2 aria-hidden="true" size={18} />
        </button>
        <button
          type="button"
          class={`${BOTON_ICONO} hidden corto:flex ${herramientas ? 'bg-turquesa text-fondo' : 'bg-fondo text-white'}`}
          aria-label="Herramientas"
          title="Herramientas"
          aria-expanded={herramientas}
          onClick={() => setHerramientas(!herramientas)}
        >
          <Settings2 aria-hidden="true" size={18} />
        </button>
      </div>
      <div class="flex shrink-0 gap-1 self-start py-0.5 sm:gap-2">
        <button type="button" class={`${BOTON} bg-tecla-clara text-fondo !px-2.5 sm:!px-3`} aria-label="Cancelar" title="Cancelar" disabled={guardando} onClick={alCancelar}>
          <X aria-hidden="true" size={18} class="sm:hidden" />
          <span class="hidden sm:inline">Cancelar</span>
        </button>
        <button type="button" class={`${BOTON} bg-ambar text-fondo !px-2.5 sm:!px-3`} aria-label="Guardar" title="Guardar" disabled={guardando} onClick={alGuardar}>
          {guardando ? <LoaderCircle aria-hidden="true" size={18} class="animate-spin motion-reduce:animate-none sm:hidden" /> : <Check aria-hidden="true" size={18} class="sm:hidden" />}
          <span class="hidden sm:inline">{guardando ? 'Preparando…' : 'Guardar'}</span>
        </button>
      </div>
    </div>
  );
};
