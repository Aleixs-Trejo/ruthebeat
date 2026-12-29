import { useStore } from '@nanostores/preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { escuchar, type Audio } from '../audio/grabadora';
import { codificarWav, limpiarNombre, moverFin, moverInicio, nombrePorDefecto, picos, reloj } from '../lib/grabacion';
import { codificarMp3 } from '../lib/mp3';
import { mezclar, SINCRONIA_MAXIMA } from '../lib/pista';
import { $toma, descartarToma } from '../stores/grabacion';
import { $sincronia, cambiarSincronia } from '../stores/pista';
import { avisar } from '../stores/toast';
import { Deslizador, Onda } from './Onda';

const BARRAS = 160;
const MODOS = { completa: 'Completa', solo: 'Solo lo que toco', ambas: 'Ambas' };
type Modo = keyof typeof MODOS;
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
  const [modo, setModo] = useState<Modo>('completa');
  const sincronia = useStore($sincronia);
  const mezcla = useMemo(
    () => toma.pista && { canales: mezclar(toma.canales, toma.pista, Math.round((sincronia / 1000) * toma.frecuencia)), frecuencia: toma.frecuencia },
    [toma, sincronia],
  );
  // La onda y la escucha muestran lo que se va a guardar.
  const audio = modo !== 'solo' && mezcla ? mezcla : toma;
  const onda = useMemo(() => picos(audio.canales, BARRAS), [audio]);
  const [nombre, setNombre] = useState(porDefecto);
  const [inicio, setInicio] = useState(0);
  const [fin, setFin] = useState(duracion);
  const [formato, setFormato] = useState<keyof typeof FORMATOS>('mp3');
  const [estado, setEstado] = useState<'pendiente' | 'guardando' | 'guardado'>('pendiente');
  const [sonando, setSonando] = useState(false);
  const [posicion, setPosicion] = useState(0);
  const reproduccion = useRef<ReturnType<typeof escuchar>>();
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
    reproduccion.current = escuchar(audio, desde, fin, () => {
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
      const final = limpiarNombre(nombre, porDefecto);
      setNombre(final);
      const archivos = modo === 'ambas' && mezcla ? [[mezcla, final], [toma, `${final}-solo`]] as const : [[audio, final]] as const;
      for (const [origen, archivo] of archivos) {
        const tramo = origen.canales.map(c => c.subarray(Math.floor(inicio * toma.frecuencia), Math.floor(fin * toma.frecuencia)));
        const partes = formato === 'mp3' ? await codificarMp3(tramo, toma.frecuencia) : [codificarWav(tramo, toma.frecuencia)];
        descargar(new Blob(partes, { type: FORMATOS[formato] }), `${archivo}.${formato}`);
      }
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

  const buscar = (segundos: number) => {
    const seguia = !!reproduccion.current;
    parar();
    const destino = Math.min(fin, Math.max(inicio, segundos));
    setPosicion(destino);
    if (seguia && destino < fin) reproducir(destino);
  };
  const mover = (borde: 'inicio' | 'fin', v: number) =>
    cambiar(() => (borde === 'inicio' ? setInicio(moverInicio(v, fin)) : setFin(moverFin(v, inicio, duracion))));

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
        <Onda onda={onda} duracion={duracion} tramo={{ inicio, fin }} marca={cabeza} etiqueta="Posición de reproducción" alBorde={mover} alMarca={buscar} />
        <Deslizador etiqueta="Inicio" valor={inicio} maximo={duracion} alCambiar={v => mover('inicio', v)} />
        <Deslizador etiqueta="Final" valor={fin} maximo={duracion} alCambiar={v => mover('fin', v)} />
        {toma.pista && (
          <>
            <fieldset class="flex flex-wrap justify-center gap-3 text-sm">
              <legend class="sr-only">Qué guardar</legend>
              {(Object.keys(MODOS) as Modo[]).map(m => (
                <label key={m} class="flex cursor-pointer items-center gap-1">
                  <input type="radio" name="modo" class="accent-ambar" checked={modo === m} onChange={() => cambiar(() => setModo(m))} />
                  {MODOS[m]}
                </label>
              ))}
            </fieldset>
            {modo !== 'solo' && <Deslizador etiqueta="Sincronía" valor={sincronia} maximo={SINCRONIA_MAXIMA} paso={5} unidad="ms" alCambiar={v => cambiar(() => cambiarSincronia(v))} />}
          </>
        )}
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
