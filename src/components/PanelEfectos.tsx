import { RotateCcw, Sparkles, X } from 'lucide-preact';
import { useRef } from 'preact/hooks';
import { alternar, EFECTOS, moverPerilla, restablecer, textoControl, type EstadoEfectos } from '../lib/efectos';
import { BOTON, BOTON_ICONO } from './estilos';
import { Perilla } from './Perilla';

const COLORES = {
  compresor: { perilla: 'text-turquesa', fondo: 'bg-turquesa' },
  wah: { perilla: 'text-ambar', fondo: 'bg-ambar' },
  bitcrusher: { perilla: 'text-rosa', fondo: 'bg-rosa' },
  ecualizador: { perilla: 'text-azul', fondo: 'bg-azul' },
  phaser: { perilla: 'text-turquesa', fondo: 'bg-turquesa' },
  tremolo: { perilla: 'text-ambar', fondo: 'bg-ambar' },
  distorsion: { perilla: 'text-rosa', fondo: 'bg-rosa' },
  chorus: { perilla: 'text-turquesa', fondo: 'bg-turquesa' },
  eco: { perilla: 'text-ambar', fondo: 'bg-ambar' },
  reverb: { perilla: 'text-azul', fondo: 'bg-azul' },
};

export const PanelEfectos = ({ efectos, alCambiar }: { efectos: EstadoEfectos; alCambiar: (efectos: EstadoEfectos) => void }) => {
  const panel = useRef<HTMLDialogElement>(null);
  const encendidos = EFECTOS.filter(({ id }) => efectos[id].activo).length;

  return (
    <>
      <button type="button" class={`${BOTON_ICONO} text-fondo ${encendidos ? 'bg-ambar' : 'bg-tecla-clara'}`} aria-label={encendidos ? `Efectos, ${encendidos} encendidos` : 'Efectos'} title="Efectos" aria-haspopup="dialog" onClick={() => panel.current!.showModal()}>
        <Sparkles aria-hidden="true" size={20} />
        {encendidos > 0 && <span aria-hidden="true" class="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-rosa text-[0.65rem] font-bold">{encendidos}</span>}
      </button>
      <dialog
        ref={panel}
        aria-label="Efectos"
        class="m-auto max-h-[96dvh] w-[96vw] max-w-5xl overflow-y-auto rounded-xl border border-black bg-panel p-2 text-white backdrop:bg-black/60"
        // Un clic en el fondo (fuera del contenido) cierra el panel.
        onClick={e => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div class="mb-2 flex items-center justify-between">
          <h2 class="flex items-center gap-2 font-bold">
            <Sparkles aria-hidden="true" size={18} />
            Efectos
          </h2>
          <button type="button" class={`${BOTON_ICONO} bg-tecla-clara text-fondo`} aria-label="Cerrar" title="Cerrar" onClick={() => panel.current!.close()}>
            <X aria-hidden="true" size={20} />
          </button>
        </div>
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
          {EFECTOS.map(({ id, nombre, controles }) => {
            const { activo, valores } = efectos[id];
            const perilla = (i: number) => (
              <Perilla
                etiqueta={controles[i]!.etiqueta}
                texto={textoControl(valores[i]!, controles[i]!)}
                valor={valores[i]!}
                color={activo ? COLORES[id].perilla : 'text-white/40'}
                compacta
                onCambio={valor => alCambiar(moverPerilla(efectos, id, i, valor))}
              />
            );
            return (
              <section key={id} class="flex flex-col items-center gap-1 rounded-lg border border-black bg-fondo p-2">
                <button type="button" class={`${BOTON} w-full ${activo ? `${COLORES[id].fondo} text-fondo` : 'bg-panel text-white'}`} aria-pressed={activo} onClick={() => alCambiar(alternar(efectos, id))}>
                  {nombre}
                </button>
                <div class="grid w-full grid-cols-2 justify-items-center">
                  {perilla(0)}
                  {perilla(1)}
                </div>
                {perilla(2)}
                <button type="button" class="flex size-8 cursor-pointer items-center justify-center rounded-md text-white/70 hover:text-white" aria-label={`Restablecer ${nombre}`} title="Restablecer" onClick={() => alCambiar(restablecer(efectos, id))}>
                  <RotateCcw aria-hidden="true" size={16} />
                </button>
              </section>
            );
          })}
        </div>
      </dialog>
    </>
  );
};
