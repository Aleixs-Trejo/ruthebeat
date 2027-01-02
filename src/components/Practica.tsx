import { useStore } from '@nanostores/preact';
import { Target } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import * as bateria from '../audio/bateria';
import { activarAudio, aplicarEfectos, atacar, fijarInstrumento, soltar } from '../audio/motor';
import { ahora, clic, sonarLento, sonarPista } from '../audio/pista';
import { etiquetaTecla, KITS, PIEZAS } from '../lib/bateria';
import { leerEfectos } from '../lib/efectos';
import { nombreNota } from '../lib/piano';
import { enTramo, partituraDe, peores, puntaje, pulsar, vencer, type Carril, type Objetivo } from '../lib/practica';
import type { Pista } from '../lib/proyecto';
import { $teclas, cargarBateria } from '../stores/bateria';
import { $proyecto, detener, fondoSin } from '../stores/estudio';
import { avisar } from '../stores/toast';
import { barrasDe } from '../lib/compas';
import { COMPASES_MAXIMOS, PARTES_POR_TIEMPO } from '../lib/secuencia';
import { BOTON } from './estilos';
import { AjustesPractica, type Ajustes } from './practica/AjustesPractica';

const TECLAS = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'KeyQ', 'KeyW'];
// Segundos que se ven venir y cuenta antes de empezar.
const VISTA = 2;
const CUENTA = 3;
const PALABRAS = { justo: 'A tiempo', temprano: 'Temprano', tarde: 'Tarde', fallado: 'Fallada' };

interface Juego {
  carriles: Carril[];
  objetivos: Objetivo[];
  cero: number;
  fin: number;
  deMas: number;
  // Canción entera a velocidad normal: cuenta para el récord.
  completa: boolean;
  parar: () => void;
}

export const Practica = ({ pista }: { pista: Pista }) => {
  const ventana = useRef<HTMLDialogElement>(null);
  const juego = useRef<Juego | null>(null);
  const cuadro = useRef(0);
  const [t, setT] = useState(0);
  const [estado, setEstado] = useState<'ajustes' | 'jugando' | 'fin'>('ajustes');
  const proyecto = useStore($proyecto)!;
  const [ajustes, setAjustes] = useState<Ajustes>({ velocidad: 1, desde: '', hasta: '', repetir: false });
  const [record, setRecord] = useState<number | null>(null);
  // El resultado de la vuelta anterior, al repetir un tramo.
  const [vuelta, setVuelta] = useState<number | null>(null);
  const clave = `ruthebeat:record:${pista.id}`;
  // Cambiar de pantalla mientras carga anula lo que venía.
  const intento = useRef(0);
  const bpm = proyecto.bpm;
  const duracion = Math.ceil((partituraDe(pista)?.objetivos.at(-1)?.en ?? 0) + 1);
  // El segundo en que empieza cada compás, hasta cubrir la última nota.
  const inicios = () => {
    if (!bpm) return [];
    const segundos = 60 / bpm / PARTES_POR_TIEMPO;
    const todos = barrasDe(proyecto.compas, COMPASES_MAXIMOS).map(b => b.inicio * segundos);
    return todos.slice(0, todos.findLastIndex(t => t < duracion - 1) + 2);
  };
  const maximo = bpm ? Math.max(1, inicios().length - 1) : duracion;
  const [ultimo, setUltimo] = useState('');
  const teclas = useStore($teclas);

  const parar = () => {
    intento.current++;
    cancelAnimationFrame(cuadro.current);
    juego.current?.parar();
  };

  const abrir = () => {
    if (!partituraDe(pista)) return avisar('Esta pista usa más de 12 notas distintas: todavía no se puede practicar.');
    detener();
    try {
      const guardado = Number(localStorage.getItem(clave) ?? NaN);
      setRecord(Number.isFinite(guardado) ? guardado : null);
    } catch {}
    setAjustes(a => ({ ...a, desde: a.desde || (bpm ? '1' : '0'), hasta: a.hasta || String(maximo) }));
    setEstado('ajustes');
    ventana.current!.showModal();
  };

  const codigoDe = (carril: Carril, i: number) => (carril.pieza ? teclas[carril.pieza] : TECLAS[i]!);

  const tocar = (i: number) => {
    const actual = juego.current;
    const carril = actual?.carriles[i];
    if (!actual || !carril) return;
    if (carril.pieza) bateria.tocar(PIEZAS.find(p => p.id === carril.pieza)!, 1);
    else {
      const nota = nombreNota(carril.midi!);
      atacar(nota);
      setTimeout(() => soltar(nota), 250);
    }
    if (estado !== 'jugando') return;
    // Lo que se oye llega con el atraso de la salida.
    const acierto = pulsar(actual.objetivos, i, ahora() - actual.cero);
    if (!acierto) actual.deMas++;
    setUltimo(acierto ? PALABRAS[acierto.estado!] : 'De más');
  };

  // El tramo elegido, en segundos de la canción.
  const tramoElegido = () => {
    const desde = Number(ajustes.desde) || 0;
    const hasta = Number(ajustes.hasta) || maximo;
    const [a, b] = [Math.min(desde, hasta), Math.max(desde, hasta)];
    if (!bpm) return { desde: a, hasta: b, entero: a <= 0 && b >= maximo };
    const todos = inicios();
    return { desde: todos[Math.max(1, a) - 1]!, hasta: todos[Math.min(maximo, Math.max(1, b))] ?? duracion, entero: a <= 1 && b >= maximo };
  };

  const empezar = async (cuenta = CUENTA) => {
    parar();
    const propio = intento.current;
    const partitura = partituraDe(pista)!;
    const { desde, hasta, entero } = tramoElegido();
    const { velocidad } = ajustes;
    const objetivos = enTramo(partitura.objetivos, desde, hasta, velocidad);
    if (!objetivos.length) {
      setEstado('ajustes');
      return avisar('En ese tramo no hay notas.');
    }
    activarAudio();
    if (pista.origen === 'bateria') {
      await cargarBateria();
      bateria.fijarKit(KITS.find(k => k.id === pista.kit) ?? KITS[0]!);
    } else await fijarInstrumento(pista.instrumento ?? 'piano');
    aplicarEfectos(leerEfectos(JSON.stringify(pista.efectos ?? null)));
    // Se cerró mientras cargaba.
    if (propio !== intento.current || !ventana.current?.open) return;

    const fondo = fondoSin(pista.id);
    const cero = ahora() + cuenta;
    const apagar = Array.from({ length: cuenta }, (_, i) => clic(cero - i - 1, i + 1 === cuenta));
    const hastaFondo = Math.min(hasta, fondo?.duration ?? 0);
    if (fondo && hastaFondo > desde) {
      apagar.push(velocidad === 1 ? sonarPista(fondo, desde, { inicio: 0, fin: hastaFondo }, false, cero, () => {}) : sonarLento(fondo, desde, hastaFondo, velocidad, cero));
    }
    // Se espera a que suene la última nota; repitiendo, hasta el final del tramo.
    const fin = ajustes.repetir ? (hasta - desde) / velocidad : objetivos.at(-1)!.en + 1;
    juego.current = { carriles: partitura.carriles, objetivos, cero, fin, deMas: 0, completa: entero && velocidad === 1, parar: () => apagar.forEach(cortar => cortar()) };
    setUltimo('');
    setEstado('jugando');

    const avanzar = () => {
      const actual = juego.current!;
      const van = ahora() - actual.cero;
      vencer(actual.objetivos, van);
      setT(van);
      if (van < actual.fin) cuadro.current = requestAnimationFrame(avanzar);
      else terminar();
    };
    avanzar();
  };

  const terminar = () => {
    const actual = juego.current!;
    vencer(actual.objetivos, Infinity);
    parar();
    const logrado = puntaje(actual.objetivos, actual.deMas);
    // Con la función: al repetir, esta vuelta se creó antes del último récord.
    if (actual.completa) {
      setRecord(anterior => {
        if (anterior !== null && anterior >= logrado) return anterior;
        try {
          localStorage.setItem(clave, String(logrado));
        } catch {}
        return logrado;
      });
    }
    if (ajustes.repetir) {
      setVuelta(logrado);
      void empezar(2);
    } else setEstado('fin');
  };

  useEffect(() => parar, []);

  const actual = juego.current;
  const cuenta = (e: Objetivo['estado']) => actual?.objetivos.filter(o => o.estado === e).length ?? 0;

  return (
    <>
      <button type="button" class={`${BOTON} mt-1 w-full bg-fondo text-white`} aria-haspopup="dialog" onClick={abrir}>
        <Target aria-hidden="true" size={18} />
        Practicar
      </button>
      <dialog
        ref={ventana}
        aria-label={`Practicar ${pista.nombre}`}
        class="m-0 h-dvh max-h-none w-full max-w-none bg-fondo p-2 text-white open:flex open:flex-col open:gap-2"
        onClose={() => {
          parar();
          juego.current = null;
          setVuelta(null);
          setEstado('ajustes');
        }}
        onKeyDown={e => {
          const i = actual?.carriles.findIndex((c, n) => codigoDe(c, n) === e.code) ?? -1;
          // La barra espaciadora no debe pulsar «Salir» a media canción.
          if (e.code === 'Space' && estado === 'jugando') e.preventDefault();
          if (i < 0 || e.repeat || e.ctrlKey || e.metaKey) return;
          e.preventDefault();
          tocar(i);
        }}
      >
        <div class="flex items-center justify-between gap-2">
          <p class="min-w-0 truncate font-bold">{pista.nombre}</p>
          <p class="text-sm tabular-nums" aria-live="polite">{estado === 'jugando' ? (t < 0 ? `Empieza en ${Math.ceil(-t)}` : ultimo) : ''}
            {estado === 'jugando' && vuelta !== null && <span class="ml-2 text-ambar">Anterior: {vuelta} %</span>}</p>
          <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} onClick={() => ventana.current!.close()}>Salir</button>
        </div>
        {estado === 'ajustes' ? (
          <AjustesPractica
            ajustes={ajustes}
            alCambiar={setAjustes}
            porCompas={!!bpm}
            maximo={maximo}
            record={record}
            alEmpezar={() => {
              setVuelta(null);
              void empezar();
            }}
          />
        ) : estado === 'fin' && actual ? (
          <div class="m-auto flex flex-col items-center gap-2 text-center" role="status">
            <p class="text-7xl font-bold text-turquesa tabular-nums">{puntaje(actual.objetivos, actual.deMas)} %</p>
            <p class="text-sm text-white/70">
              A tiempo: {cuenta('justo')} · Temprano: {cuenta('temprano')} · Tarde: {cuenta('tarde')} · Falladas: {cuenta('fallado')} · De más: {actual.deMas}
            </p>
            {record !== null && <p class="text-sm font-bold text-ambar">Tu récord: {record} %</p>}
            {bpm && peores(actual.objetivos, inicios()).length > 0 && (
              <p class="text-sm">Más fallos: {peores(actual.objetivos, inicios()).map(p => `compás ${p.compas} (${p.fallos})`).join(', ')}</p>
            )}
            <div class="flex flex-wrap justify-center gap-2">
              <button type="button" class={`${BOTON} bg-ambar text-fondo`} onClick={() => void empezar()}>Otra vez</button>
              <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} onClick={() => setEstado('ajustes')}>Cambiar ajustes</button>
            </div>
          </div>
        ) : (
          <div class="mx-auto flex w-full max-w-3xl flex-1 gap-1 overflow-hidden">
            {actual?.carriles.map((carril, i) => (
              <div key={i} class="flex min-w-0 flex-1 flex-col gap-1">
                <div class="relative flex-1 overflow-hidden rounded-md border border-black bg-panel" aria-hidden="true">
                  {actual.objetivos.map((o, n) =>
                    o.carril === i && (!o.estado || o.estado === 'fallado') && o.en - t < VISTA && t - o.en < 0.3 ? (
                      <span key={n} class={`absolute inset-x-1 h-3 -translate-y-full rounded-sm ${o.estado ? 'bg-rosa' : 'bg-turquesa'}`} style={{ top: `${(1 - (o.en - t) / VISTA) * 90}%` }} />
                    ) : null,
                  )}
                  {/* Línea donde se toca. */}
                  <span class="absolute inset-x-0 top-[90%] h-0.5 bg-ambar" />
                </div>
                <button
                  type="button"
                  class="flex h-20 cursor-pointer touch-none flex-col items-center justify-center overflow-hidden rounded-md border border-black bg-azul text-fondo select-none active:bg-ambar"
                  aria-label={carril.nombre}
                  onPointerDown={() => tocar(i)}
                >
                  <span class="max-w-full truncate text-xs font-bold">{carril.nombre}</span>
                  <span class="text-[0.65rem]">{etiquetaTecla(codigoDe(carril, i))}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </dialog>
    </>
  );
};
