import { useStore } from '@nanostores/preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { activarAudio } from '../audio/motor';
import { INSTRUMENTOS } from '../lib/instrumentos';
import { esDelPiano, midiDe, VISIBLES_MAX } from '../lib/piano';
import { interpretarTecla } from '../lib/teclado';
import { $ajustes, $cargando, $fallo, $instrumento, $octava, $sustain, $volumen, alternarDobles, alternarSustain, cambiarInstrumento, cambiarOctava, cambiarVolumen, cargarAjustes, levantar, pisarSustain, pulsar, soltarTodo } from '../stores/teclado';
import { $toma } from '../stores/grabacion';
import { BotonGrabar } from './BotonGrabar';
import { MapaPiano } from './MapaPiano';
import { PanelEfectos } from './PanelEfectos';
import { Toaster } from './Toaster';
import { VentanaGrabacion } from './VentanaGrabacion';
import { Perilla } from './Perilla';
import { Teclas } from './Teclas';
import { Visualizador } from './Visualizador';

// En vertical las teclas quedarían demasiado angostas con más.
const VISIBLES_MAX_VERTICAL = 9;
const BOTON = 'cursor-pointer whitespace-nowrap rounded-md border border-black px-3 py-2 text-sm font-bold text-fondo';

export default function Teclado({ children }: { children?: ComponentChildren }) {
  const { dobles, teclados } = useStore($ajustes);
  const sustain = useStore($sustain);
  const volumen = useStore($volumen);
  const instrumento = useStore($instrumento);
  const cargando = useStore($cargando);
  const fallo = useStore($fallo);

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

    const alPulsar = (e: KeyboardEvent) => {
      // Con la ventana de guardado abierta el teclado no suena.
      if ($toma.get()) return;
      // En el selector las letras sirven para buscar opciones.
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLSelectElement) return;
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
    };
  }, []);

  return (
    <>
      <header class="flex items-center gap-2 border-b border-black bg-panel px-2 py-1">
        {children}
        <div class="min-w-0 flex-1 portrait:hidden">
          <Visualizador />
        </div>
        <BotonGrabar />
        <select
          aria-label="Instrumento"
          class="min-w-0 cursor-pointer portrait:flex-1 rounded-md border border-black bg-turquesa px-2 py-2 text-sm font-bold text-fondo"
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
        <button type="button" class={`${BOTON} ${sustain ? 'bg-turquesa' : 'bg-tecla-clara'}`} aria-pressed={sustain} onClick={alternarSustain}>
          Sustain
        </button>
        <button type="button" class={`${BOTON} bg-rosa portrait:hidden`} aria-label={dobles ? 'Usar un teclado' : 'Usar dos teclados'} onClick={alternarDobles}>
          {dobles ? '2' : '1'}
          <span class="hidden sm:inline">{dobles ? ' teclados' : ' teclado'}</span>
        </button>
        <PanelEfectos />
        <Perilla etiqueta="Volumen" valor={volumen} onCambio={cambiarVolumen} compacta ocultarEtiqueta />
      </header>
      <VentanaGrabacion />
      <Toaster />
      <p aria-live="polite" class={`text-center text-sm text-ambar ${cargando || fallo ? 'px-2 py-1' : 'sr-only'}`}>
        {cargando ? 'Cargando instrumento...' : fallo ? 'No se pudo cargar el instrumento. Revisa tu conexión y vuelve a elegirlo.' : ''}
      </p>
      <p class="hidden px-2 py-1 text-center text-sm text-ambar portrait:block">Gira el teléfono para tocar más cómodo.</p>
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
