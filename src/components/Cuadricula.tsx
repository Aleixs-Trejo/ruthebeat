import { Component } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { IdPieza } from '../lib/bateria';
import { alargar, alternar, barras, casillaEn, celdasDe, divisionDe, partesDe, tiemposDe, type Division, type Secuencia } from '../lib/secuencia';

export interface Fila {
  clave: string;
  nombre: string;
  pieza?: IdPieza;
  midi?: number;
  oscura?: boolean;
}

// Cada tiempo, con sus 2 px de separación, ocupa en proporción a lo que dura.
const baseDe = (ancho: number, largo: number) => `${largo / 12} 0 ${((ancho + 2) * largo) / 12 - 2}px`;

interface Props {
  secuencia: Secuencia;
  teclas: boolean;
  filas: Fila[];
  // La que llevan los golpes que se pongan.
  fuerza?: number;
  // sigue: el cambio es parte del mismo gesto que el anterior.
  alCambiar: (secuencia: Secuencia, sigue?: boolean) => void;
  alPoner: (fila: Fila) => void;
  // Mientras suena, por dónde va (de 0 a 1); parada, la línea queda en `marca`.
  posicion?: () => number;
  marca: number;
  alBuscar: (marca: number) => void;
  // Con una división elegida, la regla cambia tiempos en vez de mover la línea.
  modo: Division | null;
  alDividir: (desde: number, hasta: number) => void;
}

interface Acciones {
  abajo: (e: PointerEvent, fila: Fila, paso: number) => void;
  mover: (e: PointerEvent) => void;
  soltar: () => void;
  anular: () => void;
  clic: (e: MouseEvent, fila: Fila, paso: number) => void;
  tecla: (e: KeyboardEvent, fila: Fila, paso: number) => void;
}

interface PropsFila {
  fila: Fila;
  // Resume las casillas de la fila: si no cambia, no se vuelve a dibujar.
  firma: string;
  // Ancho mínimo de cada tiempo, en píxeles.
  ancho: number;
  teclas: boolean;
  secuencia: Secuencia;
  acciones: { current: Acciones };
}

// Con 64 compases son miles de botones: solo se redibuja la fila que cambió.
// Sin preact/compat: cambiaría onChange y onBlur en toda la app.
class FilaCasillas extends Component<PropsFila> {
  shouldComponentUpdate(ahora: PropsFila) {
    const antes = this.props;
    return antes.firma !== ahora.firma || antes.ancho !== ahora.ancho || antes.fila.clave !== ahora.fila.clave;
  }

  render({ fila, ancho, teclas, secuencia, acciones }: PropsFila) {
    const celdas = celdasDe(secuencia);
    // Cada tiempo con su compás y su lugar dentro de él.
    const tiempos = barras(secuencia).flatMap((barra, compas) => barra.tiempos.map((t, k) => ({ ...t, compas, k, desde: barra.inicio })));
    return (
      <div class="flex items-center gap-0.5">
        <span class={`sticky left-0 z-20 flex h-8 w-20 shrink-0 items-center truncate bg-panel text-xs font-bold ${fila.oscura ? 'text-white/60' : ''}`} title={fila.nombre}>{fila.nombre}</span>
        {tiempos.map((t, tiempo) => {
          const division = divisionDe(secuencia, tiempo);
          return (
            // Cada tiempo mide según lo que dura: así la línea avanza pareja.
            <div key={tiempo} class="flex gap-0.5" style={{ flex: baseDe(ancho, t.largo) }}>
              {celdas
                .filter(c => c.tiempo === tiempo)
                .map(({ paso }, i) => {
                  const casilla = casillaEn(secuencia, { pieza: fila.pieza, midi: fila.midi, paso });
                  const sigue = !!casilla && casilla.paso < paso;
                  const golpe = casilla?.fuerza ?? 1;
                  // Suave se ve apagado; el acento lleva un borde interior.
                  const fondo = casilla ? (golpe < 1 ? 'bg-ambar/45' : golpe > 1 ? 'bg-ambar shadow-[inset_0_0_0_3px_white]' : 'bg-ambar') : tiempo % 2 ? 'bg-tecla-oscura' : 'bg-fondo';
                  const lugar = division === 4 || t.largo !== 12 ? `casilla ${(paso - t.desde) / 3 + 1}` : `tiempo ${t.k + 1}, ${division === 3 ? 'tresillo' : 'seisillo'} ${i + 1}`;
                  return (
                    <button
                      key={paso}
                      type="button"
                      data-paso={paso}
                      aria-pressed={!!casilla}
                      aria-label={`${fila.nombre}, compás ${t.compas + 1}, ${lugar}${golpe < 1 ? ', suave' : golpe > 1 ? ', acento' : ''}`}
                      // Sobre una nota, arrastrar de lado la alarga; en el resto, desplaza la tira.
                      class={`h-8 min-w-0 flex-1 cursor-pointer rounded border border-black select-none ${fondo} ${sigue ? '-ml-0.5 rounded-l-none border-l-0' : ''} ${teclas && casilla ? 'touch-pan-y' : 'touch-manipulation'}`}
                      onPointerDown={e => acciones.current.abajo(e, fila, paso)}
                      onPointerMove={e => acciones.current.mover(e)}
                      onPointerUp={() => acciones.current.soltar()}
                      onPointerCancel={() => acciones.current.anular()}
                      onClick={e => acciones.current.clic(e, fila, paso)}
                      onKeyDown={e => acciones.current.tecla(e, fila, paso)}
                    />
                  );
                })}
            </div>
          );
        })}
      </div>
    );
  }
}

export const Cuadricula = ({ secuencia, teclas, filas, fuerza = 1, alCambiar, alPoner, posicion, marca, alBuscar, modo, alDividir }: Props) => {
  // La nota que se está estirando, y cómo estaba todo antes de crearla.
  const arrastre = useRef<{ fila: Fila; paso: number; antes: Secuencia; actual: Secuencia; puesta: boolean; movido: boolean } | null>(null);
  const tiempos = tiemposDe(secuencia);
  const compases = barras(secuencia);
  const partes = partesDe(secuencia);
  const celdas = celdasDe(secuencia);
  // La casilla donde está la línea.
  const actual = Math.max(0, celdas.findLastIndex(c => c.paso <= marca * partes + 1e-6));
  // Con seisillos todo se ensancha para que se puedan tocar.
  const ancho = Object.values(secuencia.divisiones ?? {}).includes(6) ? 202 : 134;
  // Tiempos que se están marcando en la regla.
  const tramo = useRef<{ desde: number; hasta: number } | null>(null);
  // El puntero ya actuó sobre la casilla: su clic no debe repetirlo.
  const atendido = useRef(false);
  const marco = useRef<HTMLDivElement>(null);
  const linea = useRef<HTMLDivElement>(null);
  const acciones = useRef<Acciones>(null!);
  const area = useRef<HTMLDivElement>(null);
  // Con el dedo en la regla, mover la tira cambiaría la casilla bajo él.
  const enRegla = useRef(false);

  // Si abre a mitad de la pista, se muestra ahí. Espera a que la ventana esté visible.
  useEffect(() => {
    if (!marca) return;
    const cuadro = requestAnimationFrame(() => {
      const raya = linea.current!;
      marco.current!.scrollLeft = raya.offsetLeft + raya.parentElement!.offsetLeft - 96;
    });
    return () => cancelAnimationFrame(cuadro);
  }, []);

  // La línea empieza siempre al principio de una casilla.
  const saltar = (indice: number) => alBuscar(celdas[Math.min(celdas.length - 1, Math.max(0, indice))]!.paso / partes);
  const tocarRegla = (e: PointerEvent, empieza: boolean) => {
    const { left, width } = area.current!.getBoundingClientRect();
    const fraccion = Math.min(0.999999, Math.max(0, (e.clientX - left) / width));
    if (modo === null) return saltar(celdas.findLastIndex(c => c.paso <= fraccion * partes));
    const tiempo = tiempos.findLastIndex(t => t.inicio <= fraccion * partes);
    tramo.current = { desde: empieza ? tiempo : (tramo.current?.desde ?? tiempo), hasta: tiempo };
  };
  const soltarRegla = () => {
    enRegla.current = false;
    const marcado = tramo.current;
    tramo.current = null;
    if (marcado) alDividir(Math.min(marcado.desde, marcado.hasta), Math.max(marcado.desde, marcado.hasta));
  };

  // Se mueve sin volver a dibujar la cuadrícula en cada cuadro.
  useEffect(() => {
    if (!posicion) {
      linea.current!.style.left = `${marca * 100}%`;
      return;
    }
    let cuadro = 0;
    const avanzar = () => {
      const caja = marco.current;
      const marca = linea.current;
      // Al detener, la línea desaparece antes de que se cancele el último cuadro.
      if (!caja || !marca) return;
      marca.style.left = `${posicion() * 100}%`;
      const x = marca.offsetLeft + marca.parentElement!.offsetLeft;
      // 96 px: el ancho de los nombres, fijos a la izquierda, y un respiro.
      if (!enRegla.current && (x < caja.scrollLeft + 80 || x > caja.scrollLeft + caja.clientWidth - 16)) caja.scrollLeft = x - 96;
      cuadro = requestAnimationFrame(avanzar);
    };
    avanzar();
    return () => cancelAnimationFrame(cuadro);
  }, [posicion, marca, partes]);

  const pulsar = (fila: Fila, paso: number) => {
    const lugar = { pieza: fila.pieza, midi: fila.midi, paso, ...(fila.pieza && fuerza !== 1 && { fuerza }) };
    const puesta = !casillaEn(secuencia, lugar);
    const nueva = alternar(secuencia, lugar);
    alCambiar(nueva);
    if (puesta) alPoner(fila);
    return { nueva, puesta };
  };

  acciones.current = {
    abajo: (e, fila, paso) => {
      atendido.current = false;
      if (!teclas || e.button !== 0) return;
      const casilla = casillaEn(secuencia, { midi: fila.midi, paso });
      // Con el dedo, una casilla vacía espera al clic: así se puede desplazar.
      if (!casilla && e.pointerType !== 'mouse') return;
      atendido.current = true;
      const { nueva, puesta } = casilla ? { nueva: secuencia, puesta: false } : pulsar(fila, paso);
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      arrastre.current = { fila, paso: casilla?.paso ?? paso, antes: secuencia, actual: nueva, puesta, movido: false };
    },
    mover: e => {
      const a = arrastre.current;
      if (!a) return;
      const hasta = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-paso]')?.dataset.paso;
      if (hasta === undefined || (!a.movido && Number(hasta) === a.paso)) return;
      // Estirar una nota recién puesta, o seguir estirando, es el mismo gesto.
      const sigue = a.puesta || a.movido;
      a.movido = true;
      a.actual = alargar(a.actual, { midi: a.fila.midi, paso: a.paso }, Number(hasta));
      alCambiar(a.actual, sigue);
    },
    soltar: () => {
      const a = arrastre.current;
      arrastre.current = null;
      // Tocar una nota sin arrastrar la quita.
      if (a && !a.puesta && !a.movido) alCambiar(alternar(a.antes, { midi: a.fila.midi, paso: a.paso }));
    },
    anular: () => {
      // El gesto era para desplazar: todo queda como estaba.
      const a = arrastre.current;
      if (a && (a.puesta || a.movido)) alCambiar(a.antes, true);
      arrastre.current = null;
    },
    // detail 0: Enter o Espacio.
    clic: (e, fila, paso) => {
      if (!(e.detail && atendido.current)) pulsar(fila, paso);
    },
    tecla: (e, fila, paso) => {
      const casilla = casillaEn(secuencia, { midi: fila.midi, paso });
      if (!teclas || !e.shiftKey || e.key !== 'ArrowRight' || !casilla) return;
      e.preventDefault();
      alCambiar(alargar(secuencia, { midi: fila.midi, paso: casilla.paso }, casilla.paso + casilla.largo));
    },
  };

  return (
    <div ref={marco} class="overflow-x-auto pb-2" role="group" aria-label="Cuadrícula">
      <div class="relative flex w-max min-w-full flex-col gap-0.5 overflow-x-clip">
        <div
          role="slider"
          tabIndex={0}
          aria-label="Posición de reproducción"
          aria-valuemin={1}
          aria-valuemax={celdas.length}
          aria-valuenow={actual + 1}
          aria-valuetext={`Compás ${compases.findLastIndex(b => b.inicio <= celdas[actual]!.paso) + 1}, tiempo ${compases.findLast(b => b.inicio <= celdas[actual]!.paso)!.tiempos.findLastIndex(t => t.inicio <= celdas[actual]!.paso) + 1}${modo ? '. Enter cambia la división' : ''}`}
          class={`flex h-8 cursor-pointer touch-none items-center gap-0.5 text-xs text-white/70 select-none ${modo ? 'bg-turquesa/15' : ''}`}
          onPointerDown={e => {
            // Los primeros 80 px visibles son la columna fija: debajo hay tiempos que no se ven.
            if (e.clientX < marco.current!.getBoundingClientRect().left + 80) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            enRegla.current = true;
            tocarRegla(e, true);
          }}
          onPointerMove={e => e.currentTarget.hasPointerCapture(e.pointerId) && tocarRegla(e, false)}
          onPointerUp={soltarRegla}
          onLostPointerCapture={() => {
            enRegla.current = false;
            tramo.current = null;
          }}
          onKeyDown={e => {
            if (modo && e.key === 'Enter') {
              e.preventDefault();
              return alDividir(celdas[actual]!.tiempo, celdas[actual]!.tiempo);
            }
            const destino = { ArrowLeft: actual - 1, ArrowRight: actual + 1, Home: 0, End: celdas.length - 1 }[e.key];
            if (destino === undefined) return;
            e.preventDefault();
            saltar(destino);
          }}
        >
          <span class="sticky left-0 z-20 h-full w-20 shrink-0 bg-panel" />
          {compases.flatMap((barra, compas) =>
            barra.tiempos.map((t, k) => {
              const tiempo = compases.slice(0, compas).reduce((n, b) => n + b.tiempos.length, 0) + k;
              const division = t.largo === 12 ? divisionDe(secuencia, tiempo) : 4;
              // El compás se escribe donde cambia.
              const nuevo = k === 0 && barra.compas !== (compases[compas - 1]?.compas ?? '4/4');
              return (
                <span key={tiempo} class={`flex justify-between px-0.5 ${k === 0 ? 'font-bold text-ambar' : ''}`} style={{ flex: baseDe(ancho, t.largo) }}>
                  <span>
                    {k === 0 ? `C${compas + 1}` : k + 1}
                    {nuevo && <span class="text-turquesa"> {barra.compas}</span>}
                  </span>
                  {division !== 4 && <span class="font-bold text-turquesa">{division}</span>}
                </span>
              );
            }),
          )}
        </div>
        {filas.map(fila => (
          <FilaCasillas
            key={fila.clave}
            fila={fila}
            firma={secuencia.casillas.filter(c => c.pieza === fila.pieza && c.midi === fila.midi).map(c => `${c.paso}:${c.largo}:${c.fuerza}`).join() + JSON.stringify([secuencia.compases, secuencia.divisiones, secuencia.compas])}
            ancho={ancho}
            teclas={teclas}
            secuencia={secuencia}
            acciones={acciones}
          />
        ))}
        <div ref={area} class="pointer-events-none absolute inset-y-0 right-0 left-[5.125rem] z-10" aria-hidden="true">
          <div ref={linea} class="absolute inset-y-0 w-0.5 bg-rosa">
            <div class="absolute top-0 -left-1 size-2.5 rounded-full bg-rosa" />
          </div>
        </div>
      </div>
    </div>
  );
};
