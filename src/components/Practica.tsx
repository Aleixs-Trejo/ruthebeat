import { useStore } from '@nanostores/preact';
import { Pause, Play, Target } from 'lucide-preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as bateria from '../audio/bateria';
import { activarAudio, aplicarEfectos, atacar, fijarInstrumento, soltar } from '../audio/motor';
import { ahora, clic, sonarLento, sonarPista } from '../audio/pista';
import { KITS, PIEZAS } from '../lib/bateria';
import { leerEfectos } from '../lib/efectos';
import { nombreNota } from '../lib/piano';
import { marcar, VACIO, type Golpe } from '../lib/marcador';
import { enTramo, partituraDe, peores, puntaje, pulsar, VALE, vencer, type Carril, type Objetivo } from '../lib/practica';
import type { Pista } from '../lib/proyecto';
import { $teclas, cargarBateria } from '../stores/bateria';
import { $proyecto, detener, fondoSin } from '../stores/estudio';
import { avisar } from '../stores/toast';
import { barrasDe } from '../lib/compas';
import { COMPASES_MAXIMOS, PARTES_POR_TIEMPO } from '../lib/secuencia';
import { Ayuda } from './Ayuda';
import { BOTON } from './estilos';
import { AjustesPractica, type Ajustes } from './practica/AjustesPractica';
import { crearPintor, type Cuadro } from './practica/dibujar';
import { Escenario } from './practica/Escenario';
import { Marcador, type Estado } from './practica/Marcador';
import { Pads } from './practica/Pads';
import { Resultado } from './practica/Resultado';

const bomboDe = (carriles: Carril[]) => carriles.findIndex(c => c.pieza === 'bombo');
const TECLAS = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'KeyQ', 'KeyW'];
// Segundos de cuenta antes de empezar.
const CUENTA = 3;
const SIN_GOLPES: Estado = { ...VACIO, n: 0 };

interface Juego {
  carriles: Carril[];
  objetivos: Objetivo[];
  cero: number;
  fin: number;
  deMas: number;
  // Canción entera a velocidad normal: cuenta para el récord.
  completa: boolean;
  marcador: Estado;
  // Hasta este segundo no corre: la cuenta al volver de una pausa.
  piso: number;
  desde: number;
  hasta: number;
  velocidad: number;
  fondo: ReturnType<typeof fondoSin>;
  parar: () => void;
}

export const Practica = ({ pista }: { pista: Pista }) => {
  const ventana = useRef<HTMLDialogElement>(null);
  const juego = useRef<Juego | null>(null);
  const cuadro = useRef(0);
  const sueltas = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const [cuenta, setCuenta] = useState(0);
  const [hud, setHud] = useState(SIN_GOLPES);
  const [abierto, setAbierto] = useState(false);
  // El segundo en que se detuvo, o null si no está en pausa.
  const [pausa, setPausa] = useState<number | null>(null);
  const pads = useRef<HTMLDivElement>(null);
  const pintor = useMemo(() => crearPintor(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches), []);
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
    setAbierto(true);
    ventana.current!.showModal();
  };

  const codigoDe = (carril: Carril, i: number) => (carril.pieza ? teclas[carril.pieza] : TECLAS[i]!);

  const anotar = (golpe: Golpe) => {
    const actual = juego.current!;
    actual.marcador = { ...marcar(actual.marcador, golpe), golpe, n: actual.marcador.n + 1 };
    setHud(actual.marcador);
  };

  const tocar = (i: number) => {
    const actual = juego.current;
    const carril = actual?.carriles[i];
    if (!actual || !carril) return;
    if (carril.pieza) bateria.tocar(PIEZAS.find(p => p.id === carril.pieza)!, 1);
    else {
      const nota = nombreNota(carril.midi!);
      clearTimeout(sueltas.current.get(nota));
      soltar(nota);
      atacar(nota);
      sueltas.current.set(nota, setTimeout(() => soltar(nota), 250));
    }
    const momento = performance.now() / 1000;
    const bombo = bomboDe(actual.carriles);
    const van = ahora() - actual.cero;
    // En pausa o en la cuenta al volver, suena pero no puntúa.
    if (estado !== 'jugando' || pausa !== null || van < actual.piso) return pintor.golpear(i, actual.carriles.length, bombo, momento, false);
    // Lo que se oye llega con el atraso de la salida.
    const acierto = pulsar(actual.objetivos, i, van);
    if (!acierto) actual.deMas++;
    pintor.golpear(i, actual.carriles.length, bombo, momento, !!acierto);
    anotar(acierto ? acierto.estado! : 'demas');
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
    // Se espera a que suene la última nota; repitiendo, hasta el final del tramo.
    const fin = ajustes.repetir ? (hasta - desde) / velocidad : objetivos.at(-1)!.en + 1;
    juego.current = { carriles: partitura.carriles, objetivos, cero: 0, piso: -Infinity, fin, deMas: 0, completa: entero && velocidad === 1, marcador: SIN_GOLPES, desde, hasta, velocidad, fondo, parar: () => {} };
    setHud(SIN_GOLPES);
    setPausa(null);
    setEstado('jugando');
    sonar(0, cuenta);
    avanzar();
  };

  // Programa el audio desde un segundo de la partida, tras una cuenta.
  const sonar = (posicion: number, cuenta: number) => {
    const actual = juego.current!;
    const { desde, hasta, velocidad, fondo } = actual;
    const inicio = ahora() + cuenta;
    actual.cero = inicio - posicion;
    const apagar = Array.from({ length: cuenta }, (_, i) => clic(inicio - i - 1, i + 1 === cuenta));
    const punto = desde + posicion * velocidad;
    const hastaFondo = Math.min(hasta, fondo?.duration ?? 0);
    if (fondo && hastaFondo > punto) {
      apagar.push(velocidad === 1 ? sonarPista(fondo, punto, { inicio: 0, fin: hastaFondo }, false, inicio, () => {}) : sonarLento(fondo, punto, hastaFondo, velocidad, inicio));
    }
    actual.parar = () => apagar.forEach(cortar => cortar());
  };

  const alternarPausa = () => {
    const actual = juego.current!;
    if (pausa === null) {
      cancelAnimationFrame(cuadro.current);
      actual.parar();
      setPausa(Math.max(ahora() - actual.cero, actual.piso));
      return;
    }
    // En la cuenta de entrada se empieza de nuevo; ya tocando, sigue donde quedó.
    actual.piso = pausa < 0 ? -Infinity : pausa;
    sonar(Math.max(0, pausa), CUENTA);
    setPausa(null);
    avanzar();
  };

  const avanzar = () => {
      const actual = juego.current!;
      const van = Math.max(ahora() - actual.cero, actual.piso);
      const perdidas = actual.objetivos.filter(o => !o.estado && van - o.en > VALE).length;
      vencer(actual.objetivos, van);
      if (perdidas) {
        anotar('fallado');
        pintor.fallar(performance.now() / 1000);
      }
      // Preact no vuelve a dibujar si el número no cambió.
      const meta = Math.max(0, actual.piso);
      const real = ahora() - actual.cero;
      setCuenta(real < meta ? Math.ceil(meta - real) : 0);
      if (van < actual.fin) cuadro.current = requestAnimationFrame(avanzar);
      else terminar();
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

  // En la ventana del navegador: al cambiar de pantalla desaparece el botón enfocado
  // y el foco cae fuera del diálogo, donde este no oye las teclas.
  const alPulsar = useRef<(e: KeyboardEvent) => void>(undefined);
  alPulsar.current = e => {
    if (!ventana.current?.open || (e.target as Element).matches('input')) return;
    const i = juego.current?.carriles.findIndex((c, n) => codigoDe(c, n) === e.code) ?? -1;
    // Tocando, Esc pausa en vez de cerrar la ventana.
    if (e.code === 'Escape' && estado === 'jugando') {
      e.preventDefault();
      if (!e.repeat) alternarPausa();
      return;
    }
    // La barra espaciadora no debe pulsar «Salir» a media canción.
    if (e.code === 'Space' && estado === 'jugando' && pausa === null) e.preventDefault();
    if (i < 0 || e.repeat || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    tocar(i);
  };

  useEffect(() => {
    const oir = (e: KeyboardEvent) => alPulsar.current!(e);
    window.addEventListener('keydown', oir);
    return () => window.removeEventListener('keydown', oir);
  }, []);

  useEffect(() => parar, []);

  const actual = juego.current;
  const carriles = actual?.carriles ?? partituraDe(pista)?.carriles ?? [];
  const leerCuadro = (): Cuadro => {
    const en = estado === 'jugando' && juego.current ? (pausa ?? Math.max(ahora() - juego.current.cero, juego.current.piso)) : null;
    return {
      t: en,
      carriles: carriles.length,
      bombo: bomboDe(carriles),
      objetivos: en === null ? [] : juego.current!.objetivos,
      pulso: bpm ? 60 / bpm / ajustes.velocidad : 0.5,
      avance: en === null ? 0 : en / juego.current!.fin,
    };
  };

  return (
    <>
      <button type="button" class={`${BOTON} mt-1 w-full bg-fondo text-white`} aria-haspopup="dialog" onClick={abrir}>
        <Target aria-hidden="true" size={18} />
        Practicar
      </button>
      <dialog
        ref={ventana}
        aria-label={`Practicar ${pista.nombre}`}
        class="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-fondo p-0 text-white open:flex open:flex-col"
        onClose={() => {
          parar();
          juego.current = null;
          setVuelta(null);
          setEstado('ajustes');
          setPausa(null);
          setAbierto(false);
        }}
      >
        {abierto && <Escenario pintor={pintor} leer={leerCuadro} base={pads} />}
        <div class="relative flex flex-1 flex-col gap-2 overflow-hidden p-2">
          <div class="flex items-center justify-between gap-2 pt-1">
            <p class="min-w-0 truncate font-bold drop-shadow-[0_0_0.5rem_black]">{pista.nombre}</p>
            <div class="flex shrink-0 gap-2">
              {estado === 'jugando' && (
                <button type="button" class={`${BOTON} bg-panel text-white`} aria-label={pausa === null ? 'Pausar' : 'Continuar'} title="Esc" onClick={alternarPausa}>
                  {pausa === null ? <Pause aria-hidden="true" size={18} /> : <Play aria-hidden="true" size={18} />}
                </button>
              )}
              {estado !== 'jugando' && <Ayuda de="practica" />}
              <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} onClick={() => ventana.current!.close()}>Salir</button>
            </div>
          </div>
          {estado === 'jugando' && actual ? (
            <>
              <Marcador estado={hud} cuenta={pausa === null ? cuenta : 0} anterior={vuelta} />
              {pausa !== null && (
                <div class="absolute inset-x-0 top-1/3 corto:top-16 mx-auto flex w-max flex-col items-center gap-2 rounded-2xl border border-white/15 bg-fondo/90 p-4" role="status">
                  <p class="text-2xl font-bold">En pausa</p>
                  <button type="button" class={`${BOTON} bg-ambar text-fondo`} onClick={alternarPausa}>Seguir</button>
                  <button
                    type="button"
                    class={`${BOTON} bg-tecla-clara text-fondo`}
                    onClick={() => {
                      setVuelta(null);
                      void empezar();
                    }}
                  >
                    Reiniciar
                  </button>
                </div>
              )}
              <Pads carriles={actual.carriles} codigoDe={codigoDe} alTocar={tocar} base={pads} />
            </>
          ) : (
            <div class="flex min-h-0 flex-1 flex-col overflow-y-auto">
              <div class="m-auto w-full max-w-md rounded-2xl border border-white/15 bg-fondo/85 p-4 backdrop-blur-sm">
                {estado === 'fin' && actual ? (
                  <Resultado
                    objetivos={actual.objetivos}
                    deMas={actual.deMas}
                    marcador={actual.marcador}
                    record={record}
                    fallos={bpm ? peores(actual.objetivos, inicios()) : []}
                    alRepetir={() => void empezar()}
                    alAjustar={() => setEstado('ajustes')}
                  />
                ) : (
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
                )}
              </div>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
};
