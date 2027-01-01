import { useStore } from '@nanostores/preact';
import { Target } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import * as bateria from '../audio/bateria';
import { activarAudio, aplicarEfectos, atacar, fijarInstrumento, soltar } from '../audio/motor';
import { ahora, clic, sonarPista } from '../audio/pista';
import { etiquetaTecla, KITS, PIEZAS } from '../lib/bateria';
import { leerEfectos } from '../lib/efectos';
import { nombreNota } from '../lib/piano';
import { partituraDe, puntaje, pulsar, vencer, type Carril, type Objetivo } from '../lib/practica';
import type { Pista } from '../lib/proyecto';
import { $teclas, cargarBateria } from '../stores/bateria';
import { detener, fondoSin } from '../stores/estudio';
import { avisar } from '../stores/toast';
import { BOTON } from './estilos';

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
  parar: () => void;
}

export const Practica = ({ pista }: { pista: Pista }) => {
  const ventana = useRef<HTMLDialogElement>(null);
  const juego = useRef<Juego | null>(null);
  const cuadro = useRef(0);
  const [t, setT] = useState(0);
  const [estado, setEstado] = useState<'jugando' | 'fin'>('fin');
  const [ultimo, setUltimo] = useState('');
  const teclas = useStore($teclas);

  const parar = () => {
    cancelAnimationFrame(cuadro.current);
    juego.current?.parar();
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
    if (estado === 'fin') return;
    // Lo que se oye llega con el atraso de la salida.
    const acierto = pulsar(actual.objetivos, i, ahora() - actual.cero);
    if (!acierto) actual.deMas++;
    setUltimo(acierto ? PALABRAS[acierto.estado!] : 'De más');
  };

  const empezar = async () => {
    parar();
    const partitura = partituraDe(pista);
    if (!partitura) return avisar('Esta pista usa más de 12 notas distintas: todavía no se puede practicar.');
    detener();
    activarAudio();
    ventana.current!.showModal();
    if (pista.origen === 'bateria') {
      await cargarBateria();
      bateria.fijarKit(KITS.find(k => k.id === pista.kit) ?? KITS[0]!);
    } else await fijarInstrumento(pista.instrumento ?? 'piano');
    aplicarEfectos(leerEfectos(JSON.stringify(pista.efectos ?? null)));
    // Se cerró mientras cargaba.
    if (!ventana.current?.open) return;

    const fondo = fondoSin(pista.id);
    const cero = ahora() + CUENTA;
    const apagar = [1, 2, 3].map(n => clic(cero - n, n === 3));
    if (fondo) apagar.push(sonarPista(fondo, 0, { inicio: 0, fin: fondo.duration }, false, cero, () => {}));
    const fin = partitura.objetivos.at(-1)!.en + 1;
    juego.current = { ...partitura, cero, fin, deMas: 0, parar: () => apagar.forEach(cortar => cortar()) };
    setUltimo('');
    setEstado('jugando');

    const avanzar = () => {
      const actual = juego.current!;
      const van = ahora() - actual.cero;
      vencer(actual.objetivos, van);
      setT(van);
      if (van < actual.fin) cuadro.current = requestAnimationFrame(avanzar);
      else {
        parar();
        setEstado('fin');
      }
    };
    avanzar();
  };

  useEffect(() => parar, []);

  const actual = juego.current;
  const cuenta = (e: Objetivo['estado']) => actual?.objetivos.filter(o => o.estado === e).length ?? 0;

  return (
    <>
      <button type="button" class={`${BOTON} mt-1 w-full bg-fondo text-white`} aria-haspopup="dialog" onClick={empezar}>
        <Target aria-hidden="true" size={18} />
        Practicar
      </button>
      <dialog
        ref={ventana}
        aria-label={`Practicar ${pista.nombre}`}
        class="m-0 h-dvh max-h-none w-full max-w-none bg-fondo p-2 text-white open:flex open:flex-col open:gap-2"
        onClose={() => {
          parar();
          setEstado('fin');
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
          <p class="text-sm tabular-nums" aria-live="polite">{estado === 'jugando' ? (t < 0 ? `Empieza en ${Math.ceil(-t)}` : ultimo) : ''}</p>
          <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} onClick={() => ventana.current!.close()}>Salir</button>
        </div>
        {estado === 'fin' && actual ? (
          <div class="m-auto flex flex-col items-center gap-2 text-center" role="status">
            <p class="text-7xl font-bold text-turquesa tabular-nums">{puntaje(actual.objetivos, actual.deMas)} %</p>
            <p class="text-sm text-white/70">
              A tiempo: {cuenta('justo')} · Temprano: {cuenta('temprano')} · Tarde: {cuenta('tarde')} · Falladas: {cuenta('fallado')} · De más: {actual.deMas}
            </p>
            <button type="button" class={`${BOTON} bg-ambar text-fondo`} onClick={empezar}>Otra vez</button>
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
