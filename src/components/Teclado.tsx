import { useStore } from '@nanostores/preact';
import { Infinity, RotateCw, Rows2, Square } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { activarAudio } from '../audio/motor';
import { INSTRUMENTOS } from '../lib/instrumentos';
import { esDelPiano, midiDe, VISIBLES_MAX } from '../lib/piano';
import { interpretarTecla } from '../lib/teclado';
import { $ajustes, $cargando, $fallo, $instrumento, $octava, $sustain, $volumen, alternarDobles, alternarSustain, cambiarInstrumento, cambiarOctava, cambiarVolumen, cargarAjustes, levantar, pisarSustain, pulsar, soltarTodo } from '../stores/teclado';
import { $cuenta, $toma } from '../stores/grabacion';
import { cargarSincronia, silenciar } from '../stores/pista';
import { BotonGrabar } from './BotonGrabar';
import { BOTON_ICONO } from './estilos';
import { MapaPiano } from './MapaPiano';
import { PanelEfectos } from './PanelEfectos';
import { Toaster } from './Toaster';
import { VentanaGrabacion } from './VentanaGrabacion';
import { BotonesTransporte, BotonPista } from './VentanaPista';
import { Perilla } from './Perilla';
import { Teclas } from './Teclas';
import { Visualizador } from './Visualizador';

// En vertical las teclas quedarían demasiado angostas con más.
const VISIBLES_MAX_VERTICAL = 9;

export default function Teclado({ children }: { children?: ComponentChildren }) {
  const { dobles, teclados } = useStore($ajustes);
  const sustain = useStore($sustain);
  const volumen = useStore($volumen);
  const instrumento = useStore($instrumento);
  const cargando = useStore($cargando);
  const fallo = useStore($fallo);
  const cuenta = useStore($cuenta);

  const [vertical, setVertical] = useState(false);
  const maximo = vertical ? VISIBLES_MAX_VERTICAL : VISIBLES_MAX;

  useEffect(() => {
    const consulta = matchMedia('(orientation: portrait)');
    const actualizar = () => setVertical(consulta.matches);
    actualizar();
    consulta.addEventListener('change', actualizar);
    return () => consulta.removeEventListener('change', actualizar);
  }, []);

  useEffect(() => {
    cargarAjustes();
    cargarSincronia();

    const alPulsar = (e: KeyboardEvent) => {
      // Con la ventana de guardado abierta el teclado no suena.
      if ($toma.get()) return;
      // En el selector las letras sirven para buscar opciones.
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      // Con el panel abierto, la barra espaciadora activa sus botones.
      if (e.code === 'Space' && (e.target as Element).closest?.('dialog')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) pisarSustain(true);
        return;
      }
      if (e.repeat) return;
      const accion = interpretarTecla(e.key);
      if (!accion) return;
      if ('octava' in accion) return cambiarOctava(accion.octava);
      const midi = midiDe(accion.nota, $octava.get());
      if (esDelPiano(midi)) pulsar(e.code, midi);
    };
    const alSoltar = (e: KeyboardEvent) => {
      if ($toma.get()) return;
      if (e.code === 'Space') {
        e.preventDefault();
        pisarSustain(false);
        return;
      }
      levantar(e.code);
    };
    // Al cambiar de ventana o de app no llegan los finales de tecla ni de toque.
    const callar = () => {
      pisarSustain(false);
      soltarTodo();
    };

    const escuchas = [
      [window, 'keydown', alPulsar],
      [window, 'keyup', alSoltar],
      [window, 'blur', callar],
      [document, 'visibilitychange', callar],
      [window, 'pointerup', activarAudio],
      [window, 'touchend', activarAudio],
      [window, 'keydown', activarAudio],
    ] as [EventTarget, string, EventListener][];
    escuchas.forEach(([destino, tipo, fn]) => destino.addEventListener(tipo, fn));
    return () => {
      escuchas.forEach(([destino, tipo, fn]) => destino.removeEventListener(tipo, fn));
      callar();
      silenciar();
    };
  }, []);

  return (
    <>
      <header class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-black bg-panel px-2 py-1">
        <nav aria-label="Navegación">{children}</nav>
        <div class="hidden min-w-0 flex-1 md:block portrait:hidden">
          <Visualizador />
        </div>
        <div role="group" aria-label="Grabación y pista" class="flex items-center gap-1 rounded-lg bg-fondo p-0.5">
          <BotonGrabar />
          <BotonPista />
          <BotonesTransporte />
        </div>
        <div role="group" aria-label="Sonido" class="flex min-w-0 flex-1 items-center justify-end gap-1 md:flex-none portrait:basis-full">
          <select
            aria-label="Instrumento"
            name="instrumento"
            class="h-10 min-w-0 flex-1 cursor-pointer rounded-md border border-black bg-turquesa px-2 text-sm font-bold text-fondo md:flex-none portrait:min-w-32"
            value={instrumento}
            onChange={e => {
              cambiarInstrumento(e.currentTarget.value);
              // Devuelve las letras al teclado musical.
              e.currentTarget.blur();
            }}
          >
            {INSTRUMENTOS.map(({ id, nombre }) => (
              <option key={id} value={id}>{nombre}</option>
            ))}
          </select>
          <button type="button" class={`${BOTON_ICONO} text-fondo ${sustain ? 'bg-turquesa' : 'bg-tecla-clara'}`} aria-label="Sustain" title="Sustain (barra espaciadora)" aria-pressed={sustain} onClick={alternarSustain}>
            <Infinity aria-hidden="true" size={20} />
          </button>
          <button type="button" class={`${BOTON_ICONO} bg-rosa text-fondo portrait:hidden`} aria-label={dobles ? 'Usar un teclado' : 'Usar dos teclados'} title={dobles ? 'Usar un teclado' : 'Usar dos teclados'} onClick={alternarDobles}>
            {dobles ? <Rows2 aria-hidden="true" size={20} /> : <Square aria-hidden="true" size={20} />}
          </button>
          <PanelEfectos />
          <Perilla etiqueta="Volumen" valor={volumen} onCambio={cambiarVolumen} compacta ocultarEtiqueta />
        </div>
      </header>
      <VentanaGrabacion />
      <Toaster />
      <p aria-live="assertive" class={cuenta ? 'pointer-events-none fixed inset-0 z-10 flex items-center justify-center text-9xl font-black text-ambar drop-shadow-[0_2px_8px_black]' : 'sr-only'}>{cuenta}</p>
      <p aria-live="polite" class={`text-center text-sm text-ambar ${cargando || fallo ? 'px-2 py-1' : 'sr-only'}`}>
        {cargando ? 'Cargando instrumento…' : fallo ? 'No se pudo cargar el instrumento. Revisa tu conexión y vuelve a elegirlo.' : ''}
      </p>
      <p class="hidden items-center justify-center gap-2 px-2 py-1 text-sm text-ambar portrait:flex">
        <RotateCw aria-hidden="true" size={16} />
        Gira el teléfono
      </p>
      {/* En vertical queda solo el teclado de abajo, el de la computadora. */}
      <div class="flex min-h-0 flex-1 flex-col justify-center gap-1">
        {teclados.map((teclado, i) => {
          const vista = { inicio: teclado.inicio, visibles: Math.min(teclado.visibles, maximo) };
          return (
            <section key={i} class={`max-h-80 min-h-0 flex-1 flex-col px-1 ${i === 0 ? (dobles ? 'flex portrait:hidden' : 'hidden') : 'flex'}`}>
              <MapaPiano indice={i} maximo={maximo} {...vista} />
              <Teclas {...vista} />
            </section>
          );
        })}
      </div>
    </>
  );
}
