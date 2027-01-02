import { useStore } from '@nanostores/preact';
import { Cable, Infinity, RotateCw, Rows2, Square } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { INSTRUMENTOS } from '../lib/instrumentos';
import { esDelPiano, midiDe, VISIBLES_MAX } from '../lib/piano';
import { leerMensaje } from '../lib/midiEntrada';
import { interpretarTecla } from '../lib/teclado';
import { avisar } from '../stores/toast';
import { $ajustes, $cargando, $fallo, $instrumento, $octava, $sustain, alternarDobles, alternarSustain, cambiarInstrumento, cambiarOctava, cargarAjustes, levantar, pisarSustain, pulsar, soltarTodo } from '../stores/teclado';
import { BOTON_ICONO } from './estilos';
import { $toma } from '../stores/grabacion';
import { Ayuda } from './Ayuda';
import { BarraComun, tecladoOcupado } from './BarraComun';
import { MapaPiano } from './MapaPiano';
import { Teclas } from './Teclas';

// En vertical las teclas quedarían demasiado angostas con más.
const VISIBLES_MAX_VERTICAL = 9;

export default function Teclado({ children }: { children?: ComponentChildren }) {
  const { dobles, teclados } = useStore($ajustes);
  const sustain = useStore($sustain);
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

  // Teclado MIDI: el navegador pide permiso, así que se conecta solo al pulsar el botón.
  const [hayMidi, setHayMidi] = useState(false);
  const [midi, setMidi] = useState<MIDIAccess>();
  useEffect(() => setHayMidi('requestMIDIAccess' in navigator), []);
  useEffect(() => {
    if (!midi) return;
    const alLlegar = (e: MIDIMessageEvent) => {
      const m = e.data && leerMensaje(e.data);
      if (!m || $toma.get()) return;
      if (m.tipo === 'pedal') pisarSustain(m.pisado);
      else if (m.tipo === 'levantar') levantar(`midi-${m.midi}`);
      else if (esDelPiano(m.midi)) pulsar(`midi-${m.midi}`, m.midi, m.fuerza);
    };
    // También los que se enchufen después.
    const oir = () => midi.inputs.forEach(entrada => (entrada.onmidimessage = alLlegar));
    oir();
    midi.onstatechange = () => {
      soltarTodo();
      oir();
    };
    return () => {
      midi.onstatechange = null;
      midi.inputs.forEach(entrada => (entrada.onmidimessage = null));
      soltarTodo();
    };
  }, [midi]);

  const conectarMidi = async () => {
    try {
      const acceso = await navigator.requestMIDIAccess();
      setMidi(acceso);
      avisar(acceso.inputs.size ? 'Teclado MIDI conectado.' : 'No hay ningún teclado MIDI: enchúfalo y empezará a sonar.');
    } catch {
      avisar('El navegador no dio permiso para usar MIDI.');
    }
  };

  useEffect(() => {
    cargarAjustes();

    const alPulsar = (e: KeyboardEvent) => {
      if (tecladoOcupado(e)) return;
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
      if ('octava' in accion) return cambiarOctava(accion.octava!);
      const midi = midiDe(accion.nota!, $octava.get());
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
    ] as [EventTarget, string, EventListener][];
    escuchas.forEach(([destino, tipo, fn]) => destino.addEventListener(tipo, fn));
    return () => {
      escuchas.forEach(([destino, tipo, fn]) => destino.removeEventListener(tipo, fn));
      callar();
    };
  }, []);

  return (
    <>
      <BarraComun volver={children}>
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
        {hayMidi && (
          <button type="button" class={`${BOTON_ICONO} text-fondo ${midi ? 'bg-turquesa' : 'bg-tecla-clara'}`} aria-label="Conectar teclado MIDI" title="Conectar teclado MIDI" aria-pressed={!!midi} onClick={conectarMidi}>
            <Cable aria-hidden="true" size={20} />
          </button>
        )}
        <button type="button" class={`${BOTON_ICONO} bg-rosa text-fondo portrait:hidden`} aria-label={dobles ? 'Usar un teclado' : 'Usar dos teclados'} title={dobles ? 'Usar un teclado' : 'Usar dos teclados'} onClick={alternarDobles}>
          {dobles ? <Rows2 aria-hidden="true" size={20} /> : <Square aria-hidden="true" size={20} />}
        </button>
        <Ayuda de="teclado" />
      </BarraComun>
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
            <section key={i} class={`max-h-80 min-h-0 flex-1 flex-col px-1 portrait:max-h-none ${i === 0 ? (dobles ? 'flex portrait:hidden' : 'hidden') : 'flex'}`}>
              <MapaPiano indice={i} maximo={maximo} {...vista} />
              <Teclas {...vista} />
            </section>
          );
        })}
      </div>
    </>
  );
}
