import { useStore } from '@nanostores/preact';
import { Download, Drum, Ruler, Save, Grid3x3, Pause, Piano, Play, Rows3, SlidersHorizontal, Upload } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { COMPASES, type IdCompas } from '../lib/compas';
import { reloj } from '../lib/grabacion';
import { marcaDeEditor } from '../lib/cancion';
import { limitarBpm } from '../lib/pista';
import { COMPASES_MAXIMOS, reacomodar, secuenciaVacia } from '../lib/secuencia';
import { PISTAS_MAXIMAS, type Pista, type Proyecto } from '../lib/proyecto';
import { $mezcla, $ocupado, $ondas, $posicion, $seccion, $sonando, buscar, cambiarBpm, cambiarCompas, cambiarProyecto, cambiarSwing, cambiarVolumenGeneral, cargarArchivo, borradorDePista, detener, exportar, exportarMidi, exportarPistas, fijarSeccion, posicionActual, reproducir } from '../stores/estudio';
import { guardarArchivo } from '../stores/archivo';
import { AlSoltar } from './AlSoltar';
import { BOTON, BOTON_ICONO } from './estilos';
import { DeshacerEstudio } from './DeshacerEstudio';
import { EditorPista } from './EditorPista';
import { FilaPista } from './FilaPista';
import { GrabarMicrofono } from './GrabarMicrofono';
import { Medidor } from './Medidor';
import { Onda } from './Onda';
import { Pestanas } from './Pestanas';
import { VentanaTramo } from './VentanaTramo';
import { VistaCancion } from './VistaCancion';

const base = import.meta.env.BASE_URL;

const SWINGS = [
  { valor: 0, nombre: 'No' },
  { valor: 33, nombre: 'Suave' },
  { valor: 66, nombre: 'Medio' },
  { valor: 100, nombre: 'Fuerte' },
];
const FUNDIDO_MAXIMO = 30;
const SELECTOR_COMPAS = 'min-h-10 cursor-pointer rounded-md border border-black bg-turquesa px-2 font-bold text-fondo disabled:opacity-50';
const OPCIONES_COMPAS = COMPASES.map(c => <option key={c.id} value={c.id}>{c.id}</option>);
const PESTANAS = [
  { id: 'mezcla', nombre: 'Mezcla', Icono: SlidersHorizontal },
  { id: 'cancion', nombre: 'Canción', Icono: Rows3 },
] as const;

export const VistaProyecto = ({ proyecto }: { proyecto: Proyecto }) => {
  const mezcla = useStore($mezcla);
  const ondas = useStore($ondas);
  const posicion = useStore($posicion);
  const seccion = useStore($seccion);
  const sonando = useStore($sonando);
  const ocupado = useStore($ocupado);
  const [viva, setViva] = useState(0);
  // Lo que se está escribiendo; null cuando el campo no tiene el foco.
  const [bpm, setBpm] = useState<string | null>(null);
  const archivo = useRef<HTMLInputElement>(null);
  const [editando, setEditando] = useState<{ pista: Pista; nueva: boolean; marcaInicial?: number } | null>(null);
  const [pestana, setPestana] = useState<(typeof PESTANAS)[number]['id']>('mezcla');
  // Texto: con el foco, los campos pueden quedar vacíos.
  const [fundidos, setFundidos] = useState({ entrada: '0', salida: '0' });
  const segundos = (texto: string) => Math.min(FUNDIDO_MAXIMO, Math.max(0, Number(texto) || 0));
  const [compasTramo, setCompasTramo] = useState<IdCompas>('2/4');
  const general = proyecto.compas?.general ?? '4/4';
  const cambiarTramo = (desde: number, hasta: number) => {
    const cambios = { ...proyecto.compas?.cambios };
    for (let i = desde - 1; i < hasta; i++) cambios[i] = compasTramo;
    void cambiarCompas({ general, cambios });
  };
  const llena = proyecto.pistas.length >= PISTAS_MAXIMAS;

  useEffect(() => {
    if (!sonando) return;
    let cuadro = 0;
    const avanzar = () => {
      setViva(posicionActual());
      cuadro = requestAnimationFrame(avanzar);
    };
    avanzar();
    return () => cancelAnimationFrame(cuadro);
  }, [sonando]);

  const escribirPista = (origen: 'teclado' | 'bateria') => {
    const pista = borradorDePista(origen);
    if (pista) setEditando({ pista, nueva: true });
  };
  const duracion = mezcla?.buffer.duration ?? 0;
  const cabeza = Math.min(duracion, sonando ? viva : posicion);
  const grabar = (ruta: string, Icono: typeof Piano, nombre: string) =>
    llena ? null : (
      <a href={`${base}${ruta}/?proyecto=${proyecto.id}`} class={`${BOTON} bg-ambar text-fondo`} onClick={detener}>
        <Icono aria-hidden="true" size={18} />
        {nombre}
      </a>
    );

  return (
    <>
    {/* Mientras se genera audio no se edita nada: se perdería al guardar. */}
    <fieldset disabled={ocupado} class="flex min-w-0 flex-col gap-3">
      <div class="flex flex-wrap gap-2">
        <input
          type="text"
          aria-label="Nombre del proyecto"
          maxLength={60}
          autoComplete="off"
          class="min-h-10 min-w-0 flex-1 rounded-md border border-black bg-tecla-clara px-2 text-base font-bold text-fondo"
          value={proyecto.nombre}
          onBlur={e => {
            const nombre = e.currentTarget.value.trim();
            if (!nombre) e.currentTarget.value = proyecto.nombre;
            else if (nombre !== proyecto.nombre) void cambiarProyecto({ nombre });
          }}
        />
        <label class="flex items-center gap-1 text-sm font-bold">
          BPM
          <input
            type="number"
            inputMode="decimal"
            step="any"
            autoComplete="off"
            placeholder="120"
            class="min-h-10 w-20 rounded-md border border-black bg-tecla-clara px-2 text-base text-fondo tabular-nums"
            value={bpm ?? proyecto.bpm ?? ''}
            onFocus={e => setBpm(e.currentTarget.value)}
            onInput={e => setBpm(e.currentTarget.value)}
            onBlur={() => {
              void cambiarBpm(limitarBpm(Number(bpm)));
              setBpm(null);
            }}
            onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
          />
        </label>
        <label class="flex items-center gap-1 text-sm font-bold" title={proyecto.bpm ? undefined : 'Pon el BPM para elegir compás'}>
          Compás
          <select class={SELECTOR_COMPAS} disabled={!proyecto.bpm} value={general} onChange={e => {
            const elegido = e.currentTarget.value as IdCompas;
            // Si se cancela, el selector no debe quedar mostrando lo que no se aplicó.
            e.currentTarget.value = general;
            void cambiarCompas({ general: elegido, cambios: proyecto.compas?.cambios });
          }}>
            {OPCIONES_COMPAS}
          </select>
        </label>
        <VentanaTramo
          nombre="Cambiar compases"
          titulo="Otro compás en un tramo"
          Icono={Ruler}
          compases={COMPASES_MAXIMOS}
          propuesto={1}
          disabled={!proyecto.bpm}
          aviso={(desde, hasta) => `${desde === hasta ? `El compás ${desde} quedará` : `Del compás ${desde} al ${hasta} quedarán`} en ${compasTramo}.`}
          alAceptar={cambiarTramo}
        >
          <label class="flex items-center justify-between gap-2">
            Compás
            <select class={SELECTOR_COMPAS} value={compasTramo} onChange={e => setCompasTramo(e.currentTarget.value as IdCompas)}>
              {OPCIONES_COMPAS}
            </select>
          </label>
        </VentanaTramo>
        <label class="flex items-center gap-1 text-sm font-bold" title="Atrasa los contratiempos de las pistas escritas">
          Swing
          <select class="min-h-10 cursor-pointer rounded-md border border-black bg-turquesa px-2 font-bold text-fondo" value={proyecto.swing ?? 0} onChange={e => cambiarSwing(Number(e.currentTarget.value))}>
            {SWINGS.map(s => (
              <option key={s.valor} value={s.valor}>{s.nombre}</option>
            ))}
          </select>
        </label>
      </div>

      {mezcla && (
        <div class="flex items-center gap-2">
          <button type="button" class={`${BOTON_ICONO} bg-turquesa text-fondo`} aria-label={sonando ? 'Pausar' : 'Reproducir'} title={sonando ? 'Pausar' : 'Reproducir'} onClick={() => (sonando ? detener() : reproducir())}>
            {sonando ? <Pause aria-hidden="true" size={20} /> : <Play aria-hidden="true" size={20} />}
          </button>
          <div class="min-w-0 flex-1">
            <Onda onda={mezcla.onda} duracion={duracion} marca={cabeza} etiqueta="Posición de reproducción" alMarca={buscar} />
          </div>
          <span class="w-10 shrink-0 text-right text-sm tabular-nums">{reloj(cabeza)}</span>
        </div>
      )}
      {/* En Mezcla también da vueltas: que se vea por qué y cómo quitarlo. */}
      {seccion && (
        <button type="button" class="cursor-pointer self-center text-xs text-ambar underline" onClick={() => fijarSeccion(null)}>
          Repitiendo una sección · Quitar
        </button>
      )}
      {mezcla && <Medidor buffer={mezcla.buffer} segundos={sonando ? cabeza : duracion} />}

      <DeshacerEstudio ocupado={ocupado} />

      <Pestanas etiqueta="Vista del proyecto" pestanas={[...PESTANAS]} activa={pestana} alCambiar={setPestana}>
      {pestana === 'cancion' ? (
        <VistaCancion
          proyecto={proyecto}
          cabeza={cabeza}
          alAbrir={(pista, segundo) => {
            detener();
            setEditando({ pista, nueva: false, marcaInicial: marcaDeEditor(segundo - pista.desfase / 1000, proyecto.bpm ?? 120, pista.secuencia ?? reacomodar(secuenciaVacia(), proyecto.compas).secuencia) });
          }}
        />
      ) : (
      <>
      {mezcla && (
        <div class="flex flex-col gap-1">
          <AlSoltar etiqueta="General" valor={proyecto.volumen ?? 100} minimo={0} maximo={100} paso={1} unidad="%" alAplicar={cambiarVolumenGeneral} />
          {mezcla.tope && <p class="text-xs text-ambar">Las pistas juntas pasan del máximo: el limitador baja solo los picos.</p>}
        </div>
      )}

      {proyecto.pistas.length === 0 && <p class="text-center text-sm text-white/70">Agrega la primera pista.</p>}
      <ul class="flex flex-col gap-2">
        {proyecto.pistas.map((pista, i) => (
          <FilaPista key={pista.id} primera={i === 0} ultima={i === proyecto.pistas.length - 1} pista={pista} onda={ondas[pista.id] ?? []} bpm={proyecto.bpm}
            ocupado={ocupado}
            alEditar={() => setEditando({ pista, nueva: false })}
          />
        ))}
      </ul>

      <div role="group" aria-label="Nueva pista" class="flex flex-wrap items-center justify-center gap-2">
        {grabar('keyboard', Piano, 'Teclado')}
        {grabar('drums', Drum, 'Batería')}
        {!llena && (
          <>
            <GrabarMicrofono ocupado={ocupado} />
            <button type="button" class={`${BOTON} bg-ambar text-fondo`} disabled={ocupado} onClick={() => archivo.current!.click()}>
              <Upload aria-hidden="true" size={18} />
              Archivo
            </button>
            <input
              ref={archivo}
              type="file"
              accept="audio/*,video/mp4"
              class="hidden"
              onChange={e => {
                const elegido = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (elegido) void cargarArchivo(elegido);
              }}
            />
          </>
        )}
        {!llena &&
          (['bateria', 'teclado'] as const).map(origen => (
            <button key={origen} type="button" class={`${BOTON} bg-turquesa text-fondo`} disabled={ocupado} onClick={() => escribirPista(origen)}>
              <Grid3x3 aria-hidden="true" size={18} />
              {origen === 'bateria' ? 'Escribir batería' : 'Escribir teclado'}
            </button>
          ))}
        {llena && <p class="text-sm text-white/70">El proyecto llegó a {PISTAS_MAXIMAS} pistas.</p>}
      </div>

      <div role="group" aria-label="Exportar" class="flex flex-wrap items-center justify-center gap-2 border-t border-black pt-3">
        <div class="flex w-full flex-wrap justify-center gap-x-4 gap-y-2">
          {(['entrada', 'salida'] as const).map(lado => (
            <label key={lado} class="flex items-center gap-1 text-sm font-bold">
              {lado === 'entrada' ? 'Fundido de entrada' : 'de salida'} (s)
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={FUNDIDO_MAXIMO}
                class="min-h-10 w-16 rounded-md border border-black bg-tecla-clara px-2 text-right text-base text-fondo tabular-nums"
                value={fundidos[lado]}
                onFocus={e => Number(e.currentTarget.value) === 0 && setFundidos({ ...fundidos, [lado]: '' })}
                onInput={e => setFundidos({ ...fundidos, [lado]: e.currentTarget.value })}
                onBlur={e => setFundidos({ ...fundidos, [lado]: String(segundos(e.currentTarget.value)) })}
              />
            </label>
          ))}
        </div>
        {(['mp3', 'wav'] as const).map(f => (
          <button key={f} type="button" class={`${BOTON} bg-rosa text-fondo`} disabled={!mezcla || ocupado} onClick={() => exportar(f, segundos(fundidos.entrada), segundos(fundidos.salida))}>
            <Download aria-hidden="true" size={18} />
            {f.toUpperCase()}
          </button>
        ))}
        <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} disabled={!mezcla || ocupado} title="Un WAV por cada pista que suena" onClick={() => exportarPistas(segundos(fundidos.entrada), segundos(fundidos.salida))}>
          <Download aria-hidden="true" size={18} />
          Pistas sueltas
        </button>
        <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} disabled={ocupado} title="Las notas de todas las pistas, para otro programa de música" onClick={exportarMidi}>
          <Download aria-hidden="true" size={18} />
          MIDI
        </button>
        <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} disabled={ocupado} title="Guarda el proyecto para respaldarlo o compartirlo" onClick={() => guardarArchivo(proyecto)}>
          <Save aria-hidden="true" size={18} />
          Proyecto
        </button>
      </div>
      </>
      )}
      </Pestanas>
      <p aria-live="polite" class={ocupado ? 'sticky bottom-2 z-20 mx-auto rounded-md border border-black bg-panel px-4 py-2 text-sm font-bold text-ambar' : 'sr-only'}>{ocupado ? 'Preparando audio…' : ''}</p>
    </fieldset>
      {editando && <EditorPista key={editando.pista.id} {...editando} bpm={proyecto.bpm ?? 120} swing={proyecto.swing ?? 0} alCerrar={() => setEditando(null)} />}
    </>
  );
};
