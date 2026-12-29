import { useStore } from '@nanostores/preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { escuchar, type Audio } from '../audio/grabadora';
import { codificarWav, limpiarNombre, moverFin, moverInicio, nombrePorDefecto, picos, queAgarra, reloj } from '../lib/grabacion';
import { codificarMp3 } from '../lib/mp3';
import { $toma, descartarToma } from '../stores/grabacion';
import { avisar } from '../stores/toast';

const BARRAS = 160;
const BOTON = 'cursor-pointer rounded-md border border-black px-3 py-2 text-sm font-bold text-fondo disabled:cursor-default disabled:opacity-50';
const FORMATOS = { mp3: 'audio/mpeg', wav: 'audio/wav' };

const descargar = (archivo: Blob, nombre: string) => {
  const url = URL.createObjectURL(archivo);
  Object.assign(document.createElement('a'), { href: url, download: nombre }).click();
  // Algunos navegadores empiezan la descarga un momento después.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

const Contenido = ({ toma }: { toma: Audio }) => {
  const duracion = toma.canales[0]!.length / toma.frecuencia;
  const porDefecto = useMemo(() => nombrePorDefecto(new Date()), [toma]);
  const onda = useMemo(() => picos(toma.canales, BARRAS), [toma]);
  const [nombre, setNombre] = useState(porDefecto);
  const [inicio, setInicio] = useState(0);
  const [fin, setFin] = useState(duracion);
  const [formato, setFormato] = useState<keyof typeof FORMATOS>('mp3');
  const [estado, setEstado] = useState<'pendiente' | 'guardando' | 'guardado'>('pendiente');
  const [sonando, setSonando] = useState(false);
  const [posicion, setPosicion] = useState(0);
  const reproduccion = useRef<ReturnType<typeof escuchar>>();
  const arrastre = useRef<'inicio' | 'fin' | 'posicion'>();
  // La línea nunca queda fuera del tramo elegido.
  const cabeza = Math.min(fin, Math.max(inicio, posicion));
  const panel = useRef<HTMLDialogElement>(null);
  const guardado = estado === 'guardado';

  const parar = () => {
    if (reproduccion.current) {
      setPosicion(reproduccion.current.posicion());
      reproduccion.current.detener();
      reproduccion.current = undefined;
    }
    setSonando(false);
  };

  const reproducir = (desde: number) => {
    reproduccion.current = escuchar(toma, desde, fin, () => {
      reproduccion.current = undefined;
      setPosicion(inicio);
      setSonando(false);
    });
    setSonando(true);
  };

  useEffect(() => {
    if (!sonando) return;
    let cuadro = 0;
    const avanzar = () => {
      if (reproduccion.current) setPosicion(reproduccion.current.posicion());
      cuadro = requestAnimationFrame(avanzar);
    };
    avanzar();
    return () => cancelAnimationFrame(cuadro);
  }, [sonando]);

  useEffect(() => {
    panel.current!.showModal();
    return () => reproduccion.current?.detener();
  }, []);

  useEffect(() => {
    if (guardado) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [guardado]);

  // Al llegar al final se vuelve a empezar desde el inicio del recorte.
  const alEscuchar = () => (sonando ? parar() : reproducir(cabeza < fin - 0.05 ? cabeza : inicio));

  // Cualquier cambio deja sin guardar lo que se ve.
  const cambiar = (aplicar: () => void) => {
    parar();
    setEstado('pendiente');
    aplicar();
  };

  const guardar = async () => {
    parar();
    setEstado('guardando');
    try {
      const tramo = toma.canales.map(c => c.subarray(Math.floor(inicio * toma.frecuencia), Math.floor(fin * toma.frecuencia)));
      const partes = formato === 'mp3' ? await codificarMp3(tramo, toma.frecuencia) : [codificarWav(tramo, toma.frecuencia)];
      const final = limpiarNombre(nombre, porDefecto);
      setNombre(final);
      descargar(new Blob(partes, { type: FORMATOS[formato] }), `${final}.${formato}`);
      setEstado('guardado');
      avisar('Guardado. Búscalo en tus descargas.');
    } catch {
      setEstado('pendiente');
      avisar('No se pudo crear el archivo. Prueba con un tramo más corto.');
    }
  };

  const cerrar = () => {
    if (guardado || confirm('¿Descartar la grabación? No se puede recuperar.')) descartarToma();
  };

  const marca = (etiqueta: string, valor: number, alCambiar: (v: number) => void) => (
    <label class="flex items-center gap-2 text-sm">
      <span class="w-12">{etiqueta}</span>
      <input type="range" class="min-w-0 flex-1 accent-ambar" min="0" max={duracion} step="0.05" value={valor} aria-valuetext={`${valor.toFixed(1)} segundos`} onInput={e => cambiar(() => alCambiar(Number(e.currentTarget.value)))} />
      <span class="w-14 text-right tabular-nums">{valor.toFixed(1)} s</span>
    </label>
  );

  const x = (segundos: number) => (segundos / duracion) * BARRAS;
  const porcentaje = (segundos: number) => `${(segundos / duracion) * 100}%`;

  const buscar = (segundos: number) => {
    const seguia = !!reproduccion.current;
    parar();
    const destino = Math.min(fin, Math.max(inicio, segundos));
    setPosicion(destino);
    if (seguia && destino < fin) reproducir(destino);
  };

  const arrastrar = (e: PointerEvent) => {
    const caja = (e.currentTarget as Element).getBoundingClientRect();
    const segundos = Math.min(1, Math.max(0, (e.clientX - caja.left) / caja.width)) * duracion;
    if (arrastre.current === 'inicio') cambiar(() => setInicio(moverInicio(segundos, fin)));
    else if (arrastre.current === 'fin') cambiar(() => setFin(moverFin(segundos, inicio, duracion)));
    else buscar(segundos);
  };
  const soltar = () => (arrastre.current = undefined);

  return (
    <dialog
      ref={panel}
      aria-label="Guardar grabación"
      class="m-auto max-h-[96dvh] w-[96vw] max-w-xl overflow-y-auto rounded-xl border border-black bg-panel p-6 text-white backdrop:bg-black/60"
      onCancel={e => {
        e.preventDefault();
        cerrar();
      }}
    >
      <form
        class="flex flex-col gap-3"
        onSubmit={e => {
          e.preventDefault();
          guardar();
        }}
      >
        <label class="flex items-center gap-2 text-sm">
          Nombre
          <input
            type="text"
            class="min-w-0 flex-1 rounded-md border border-black bg-tecla-clara px-2 py-1 text-base text-fondo"
            maxLength={100}
            value={nombre}
            onInput={e => {
              setNombre(e.currentTarget.value);
              setEstado('pendiente');
            }}
            onBlur={() => !nombre.trim() && setNombre(porDefecto)}
          />
        </label>
        <div
          class="relative h-14 w-full shrink-0 cursor-pointer touch-none select-none [@media(min-height:500px)]:h-24"
          onPointerDown={e => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            const caja = e.currentTarget.getBoundingClientRect();
            const enPixeles = (segundos: number) => (segundos / duracion) * caja.width;
            arrastre.current = queAgarra(e.clientX - caja.left, e.clientY - caja.top, { inicio: enPixeles(inicio), fin: enPixeles(fin), posicion: enPixeles(cabeza) });
            arrastrar(e);
          }}
          onPointerMove={e => arrastre.current && arrastrar(e)}
          onPointerUp={soltar}
          onPointerCancel={soltar}
        >
        <svg viewBox={`0 0 ${BARRAS} 40`} preserveAspectRatio="none" class="size-full rounded-md border border-black bg-fondo" aria-hidden="true">
          {onda.map((pico, i) => (
            <rect key={i} x={i + 0.15} width="0.7" y={20 - Math.max(0.5, pico * 19)} height={Math.max(1, pico * 38)} class="fill-turquesa" />
          ))}
          <rect width={x(inicio)} height="40" class="fill-black opacity-70" />
          <rect x={x(fin)} width={BARRAS - x(fin)} height="40" class="fill-black opacity-70" />
        </svg>
          {/* Bordes del recorte: cada uno crece hacia dentro del tramo para no salirse de la onda. */}
          <span aria-hidden="true" class="absolute inset-y-0 flex w-2.5 cursor-ew-resize items-center justify-center rounded-l-md bg-ambar after:h-1/3 after:w-0.5 after:bg-fondo" style={{ left: porcentaje(inicio) }} />
          <span aria-hidden="true" class="absolute inset-y-0 flex w-2.5 -translate-x-full cursor-ew-resize items-center justify-center rounded-r-md bg-ambar after:h-1/3 after:w-0.5 after:bg-fondo" style={{ left: porcentaje(fin) }} />
          <div
            role="slider"
            tabIndex={0}
            aria-label="Posición de reproducción"
            aria-valuemin={0}
            aria-valuemax={Math.round(duracion * 10) / 10}
            aria-valuenow={Math.round(cabeza * 10) / 10}
            aria-valuetext={`${cabeza.toFixed(1)} segundos`}
            class="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white before:absolute before:-top-1 before:left-1/2 before:size-3.5 before:-translate-x-1/2 before:rounded-full before:border before:border-black before:bg-white"
            style={{ left: porcentaje(cabeza) }}
            onKeyDown={e => {
              const paso = { ArrowLeft: -0.5, ArrowRight: 0.5, Home: -duracion, End: duracion }[e.key];
              if (paso === undefined) return;
              e.preventDefault();
              buscar(cabeza + paso);
            }}
          />
        </div>
        {marca('Inicio', inicio, v => setInicio(moverInicio(v, fin)))}
        {marca('Final', fin, v => setFin(moverFin(v, inicio, duracion)))}
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" class={`${BOTON} bg-turquesa`} onClick={alEscuchar}>{sonando ? 'Pausar' : 'Escuchar'}</button>
          <span class="text-sm tabular-nums">Duración: {reloj(fin - inicio)}</span>
          <fieldset class="flex gap-3 text-sm">
            <legend class="sr-only">Formato</legend>
            {(['mp3', 'wav'] as const).map(f => (
              <label key={f} class="flex cursor-pointer items-center gap-1">
                <input type="radio" name="formato" class="accent-ambar" checked={formato === f} onChange={() => cambiar(() => setFormato(f))} />
                {f.toUpperCase()}
              </label>
            ))}
          </fieldset>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" class={`${BOTON} bg-tecla-clara`} onClick={cerrar}>{guardado ? 'Cerrar' : 'Descartar'}</button>
          <button type="submit" class={`${BOTON} bg-rosa`} disabled={estado === 'guardando'}>{estado === 'guardando' ? 'Preparando...' : 'Guardar'}</button>
        </div>
      </form>
    </dialog>
  );
};

export const VentanaGrabacion = () => {
  const toma = useStore($toma);
  return toma && <Contenido toma={toma} />;
};
