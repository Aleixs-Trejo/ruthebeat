import { useStore } from '@nanostores/preact';
import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { activarAudio } from '../audio/motor';
import { $cuenta, $toma } from '../stores/grabacion';
import { cargarSincronia, silenciar } from '../stores/pista';
import { $volumen, cambiarVolumen } from '../stores/teclado';
import { BotonGrabar } from './BotonGrabar';
import { PanelEfectos } from './PanelEfectos';
import { Perilla } from './Perilla';
import { Toaster } from './Toaster';
import { VentanaGrabacion } from './VentanaGrabacion';
import { BotonesTransporte, BotonPista } from './VentanaPista';
import { Visualizador } from './Visualizador';

// Con la ventana de guardado abierta, o escribiendo, las teclas no tocan el instrumento.
export const tecladoOcupado = (e: KeyboardEvent) =>
  !!$toma.get() || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement;

interface Props {
  // El enlace para volver.
  volver: ComponentChildren;
  // Los controles propios del instrumento.
  children: ComponentChildren;
}

export const BarraComun = ({ volver, children }: Props) => {
  const volumen = useStore($volumen);
  const cuenta = useStore($cuenta);

  useEffect(() => {
    cargarSincronia();
    const gestos = ['pointerup', 'touchend', 'keydown'];
    gestos.forEach(gesto => window.addEventListener(gesto, activarAudio));
    return () => {
      gestos.forEach(gesto => window.removeEventListener(gesto, activarAudio));
      silenciar();
    };
  }, []);

  return (
    <>
      <header class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-black bg-panel px-2 py-1">
        <nav aria-label="Navegación">{volver}</nav>
        <div class="hidden min-w-0 flex-1 md:block portrait:hidden">
          <Visualizador />
        </div>
        <div role="group" aria-label="Grabación y pista" class="flex items-center gap-1 rounded-lg bg-fondo p-0.5">
          <BotonGrabar />
          <BotonPista />
          <BotonesTransporte />
        </div>
        <div role="group" aria-label="Sonido" class="flex min-w-0 flex-1 items-center justify-end gap-1 md:flex-none portrait:basis-full">
          {children}
          <PanelEfectos />
          <Perilla etiqueta="Volumen" valor={volumen} onCambio={cambiarVolumen} compacta ocultarEtiqueta />
        </div>
      </header>
      <VentanaGrabacion />
      <Toaster />
      <p aria-live="assertive" class={cuenta ? 'pointer-events-none fixed inset-0 z-10 flex items-center justify-center text-9xl font-black text-ambar drop-shadow-[0_2px_8px_black]' : 'sr-only'}>{cuenta}</p>
    </>
  );
};
