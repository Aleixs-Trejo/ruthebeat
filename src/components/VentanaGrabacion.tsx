import { confirmar } from '../stores/confirmacion';
import { useStore } from '@nanostores/preact';
import { ArrowLeftFromLine, ArrowRightFromLine, Clock, Download, FileMusic, Pause, Play, Plus, Scissors, Share2, Trash, X } from 'lucide-preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { escuchar, type Audio } from '../audio/grabadora';
import { codificarWav, limpiarNombre, moverFin, moverInicio, nombrePorDefecto, picos, reloj } from '../lib/grabacion';
import { codificarMp3 } from '../lib/mp3';
import { mezclar, SINCRONIA_MAXIMA } from '../lib/pista';
import { $toma, descartarToma } from '../stores/grabacion';
import { $sincronia, cambiarSincronia } from '../stores/pista';
import { $sesion, anadirToma, volverAlProyecto } from '../stores/sesion';
import { descargar } from '../lib/descarga';
import { avisar } from '../stores/toast';
import { BOTON, BOTON_ICONO, VENTANA } from './estilos';
import { Deslizador, Onda } from './Onda';
import { Pestanas } from './Pestanas';

const BARRAS = 160;
const MODOS = { completa: 'Completa', solo: 'Solo lo que toco', ambas: 'Ambas' };
type Modo = keyof typeof MODOS;
const PESTANAS = [
  { id: 'recorte' as const, nombre: 'Recorte', Icono: Scissors },
  { id: 'exportar' as const, nombre: 'Exportar', Icono: Share2 },
];
const FORMATOS = { mp3: 'audio/mpeg', wav: 'audio/wav' };

const Contenido = ({ toma }: { toma: Audio }) => {
  const duracion = toma.canales[0]!.length / toma.frecuencia;
  const porDefecto = useMemo(() => nombrePorDefecto(new Date()), [toma]);
  const [activa, setActiva] = useState<'recorte' | 'exportar'>('recorte');
  const [modo, setModo] = useState<Modo>('completa');
  const sincronia = useStore($sincronia);
  const sesion = useStore($sesion);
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
  const reproduccion = useRef<ReturnType<typeof escuchar>>(undefined);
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
      // En el Estudio solo se descarga lo tocado; la canción completa se exporta desde el proyecto.
      const archivos = sesion ? [[toma, final]] as const : modo === 'ambas' && mezcla ? [[mezcla, final], [toma, `${final}-solo`]] as const : [[audio, final]] as const;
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

  const anadir = async () => {
    parar();
    setEstado('guardando');
    const origen = location.pathname.includes('drums') ? 'bateria' : 'teclado';
    if (!(await anadirToma(toma, sincronia, inicio, fin, origen))) return setEstado('pendiente');
    setEstado('guardado');
    // Se espera a que se quite el aviso de salida antes de navegar.
    setTimeout(volverAlProyecto, 100);
  };

  const cerrar = async () => {
    if (guardado || (await confirmar('¿Descartar la grabación? No se puede recuperar.', 'Descartar'))) descartarToma();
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
      class={VENTANA}
      onCancel={e => {
        e.preventDefault();
        cerrar();
      }}
    >
      <form
        class="flex flex-col gap-2"
        onSubmit={e => {
          e.preventDefault();
          guardar();
        }}
      >
        <label class="flex items-center gap-2 text-sm" title="Nombre del archivo">
          <FileMusic aria-hidden="true" size={20} class="shrink-0" />
          <span class="sr-only">Nombre del archivo</span>
          <input
            type="text"
            name="archivo"
            autoComplete="off"
            spellcheck={false}
            class="min-h-10 min-w-0 flex-1 rounded-md border border-black bg-tecla-clara px-2 text-base text-fondo"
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
        <Pestanas etiqueta="Ajustes de la grabación" pestanas={PESTANAS} activa={activa} alCambiar={setActiva}>
          {activa === 'recorte' ? (
            <>
              <Deslizador etiqueta="Inicio" Icono={ArrowRightFromLine} valor={inicio} maximo={duracion} alCambiar={v => mover('inicio', v)} />
              <Deslizador etiqueta="Final" Icono={ArrowLeftFromLine} valor={fin} maximo={duracion} alCambiar={v => mover('fin', v)} />
            </>
          ) : (
            <>
              {toma.pista && !sesion && (
                <fieldset class="flex flex-wrap justify-center gap-x-4 text-sm">
                  <legend class="sr-only">Qué guardar</legend>
                  {(Object.keys(MODOS) as Modo[]).map(m => (
                    <label key={m} class="flex min-h-8 cursor-pointer items-center gap-1">
                      <input type="radio" name="modo" class="accent-ambar" checked={modo === m} onChange={() => cambiar(() => setModo(m))} />
                      {MODOS[m]}
                    </label>
                  ))}
                </fieldset>
              )}
              <fieldset class="flex justify-center gap-4 text-sm">
                <legend class="sr-only">Formato</legend>
                {(['mp3', 'wav'] as const).map(f => (
                  <label key={f} class="flex min-h-8 cursor-pointer items-center gap-1">
                    <input type="radio" name="formato" class="accent-ambar" checked={formato === f} onChange={() => cambiar(() => setFormato(f))} />
                    {f.toUpperCase()}
                  </label>
                ))}
              </fieldset>
              {toma.pista && modo !== 'solo' && <Deslizador etiqueta="Sincronía" valor={sincronia} maximo={SINCRONIA_MAXIMA} paso={5} unidad="ms" alCambiar={v => cambiar(() => cambiarSincronia(v))} />}
            </>
          )}
        </Pestanas>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class={`${BOTON_ICONO} bg-turquesa text-fondo`} aria-label={sonando ? 'Pausar' : 'Escuchar'} title={sonando ? 'Pausar' : 'Escuchar'} onClick={alEscuchar}>
            {sonando ? <Pause aria-hidden="true" size={20} /> : <Play aria-hidden="true" size={20} />}
          </button>
          <span class="mr-auto flex items-center gap-1 text-sm tabular-nums" title="Duración">
            <Clock aria-hidden="true" size={16} />
            <span class="sr-only">Duración:</span>
            {reloj(fin - inicio)}
          </span>
          <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} onClick={cerrar}>
            {guardado ? <X aria-hidden="true" size={18} /> : <Trash aria-hidden="true" size={18} />}
            {guardado ? 'Cerrar' : sesion ? 'Repetir' : 'Descartar'}
          </button>
          <button type="submit" class={`${BOTON} bg-rosa text-fondo`} disabled={estado === 'guardando'}>
            <Download aria-hidden="true" size={18} />
            {estado === 'guardando' ? 'Preparando…' : sesion ? 'Descargar' : 'Guardar'}
          </button>
          {sesion && (
            <button type="button" class={`${BOTON} bg-turquesa text-fondo`} disabled={estado === 'guardando'} onClick={anadir}>
              <Plus aria-hidden="true" size={18} />
              {estado === 'guardando' ? 'Preparando…' : 'Añadir al proyecto'}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
};

export const VentanaGrabacion = () => {
  const toma = useStore($toma);
  return toma && <Contenido toma={toma} />;
};
