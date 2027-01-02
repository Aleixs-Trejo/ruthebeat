import { Component } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { IdPieza } from '../lib/bateria';
import { alargar, alternar, barras, casillaEn, celdasDe, COMPASES_MAXIMOS, divisionDe, partesDe, tiemposDe, type Casilla, type Division, type Secuencia } from '../lib/secuencia';
import { notasDeAcorde, type IdAcorde } from '../lib/acordes';
import { estirar, filaDe, frenar, quitar, type Portapapeles, type Recuadro } from '../lib/seleccion';
import { FranjaPedal } from './editor/FranjaPedal';
import { camaraEn, type Vista } from '../lib/vista';
import { tramoVisible } from '../lib/tramoVisible';

export interface Fila {
  clave: string;
  nombre: string;
  pieza?: IdPieza;
  midi?: number;
  oscura?: boolean;
  escala?: 'tonica' | 'dentro' | 'fuera';
}

const COMPASES_ENTEROS = 16;
// Ancho de la columna de nombres con su separación.
const NOMBRES = 82;

// Cada tiempo, con sus 2 px de separación, ocupa en proporción a lo que dura.
const baseDe = (ancho: number, largo: number) => `${largo / 12} 0 ${((ancho + 2) * largo) / 12 - 2}px`;

interface Props {
  secuencia: Secuencia;
  teclas: boolean;
  filas: Fila[];
  // La que llevan los golpes que se pongan.
  fuerza?: number;
  flame?: boolean;
  redoble?: Casilla['redoble'];
  zoom: number;
  acorde: IdAcorde | '';
  // sigue: el cambio es parte del mismo gesto que el anterior.
  alCambiar: (secuencia: Secuencia, sigue?: boolean) => void;
  alPoner: (fila: Fila) => void;
  // Mientras suena, por dónde va (de 0 a 1); parada, la línea queda en `marca`.
  posicion?: () => number;
  marca: number;
  // Cómo acompaña la tira a la línea y, en continuo, dónde la deja (0 a 1).
  vista: Vista;
  fraccion: number;
  alBuscar: (marca: number) => void;
  // Con una división elegida, la regla cambia tiempos en vez de mover la línea.
  modo: Division | null;
  alDividir: (desde: number, hasta: number) => void;
  seleccion: Casilla[];
  // Modo «Seleccionar»: arrastrar dibuja el recuadro sin tecla.
  seleccionando: boolean;
  // Lo que sigue al cursor hasta que un clic lo suelta.
  pegando?: Portapapeles;
  alSeleccionar: (recuadro: Recuadro | null) => void;
  alMover: (dPaso: number, dFila: number) => void;
  alSoltarPegado: (paso: number, fila: number) => void;
}

interface Punto {
  paso: number;
  fila: number;
}

interface Sombra extends Punto {
  largo: number;
}

// La casilla bajo el puntero.
const puntoDe = (elemento: Element | null | undefined): Punto | undefined => {
  const casilla = elemento?.closest<HTMLElement>('[data-paso]');
  return casilla ? { paso: Number(casilla.dataset.paso), fila: Number(casilla.dataset.fila) } : undefined;
};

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
  baja: boolean;
  teclas: boolean;
  secuencia: Secuencia;
  acciones: { current: Acciones };
  seleccion: Casilla[];
  sombra: Sombra[];
  recuadro?: Recuadro;
  seleccionando: boolean;
  // Los compases que se dibujan y el ancho de lo que queda antes y después.
  desde: number;
  hasta: number;
  antes: number;
  despues: number;
}

// Un hueco del ancho de los compases que no se dibujan.
const Hueco = ({ ancho }: { ancho: number }) => (ancho > 0 ? <div class="shrink-0" style={{ width: `${ancho}px` }} /> : null);

// En pistas largas son miles de botones: solo se redibuja la fila que cambió.
// Sin preact/compat: cambiaría onChange y onBlur en toda la app.
class FilaCasillas extends Component<PropsFila> {
  shouldComponentUpdate(ahora: PropsFila) {
    const antes = this.props;
    return antes.firma !== ahora.firma || antes.ancho !== ahora.ancho || antes.baja !== ahora.baja || antes.fila.clave !== ahora.fila.clave || antes.desde !== ahora.desde || antes.hasta !== ahora.hasta;
  }

  render({ fila, ancho, baja, teclas, secuencia, acciones, seleccion, sombra, recuadro, seleccionando, desde, hasta, antes, despues }: PropsFila) {
    const numero = filaDe(fila);
    const celdas = celdasDe(secuencia);
    // Cada tiempo con su compás y su lugar dentro de él.
    const tiempos = barras(secuencia).flatMap((barra, compas) => barra.tiempos.map((t, k) => ({ ...t, compas, k, desde: barra.inicio })));
    return (
      <div class="flex items-center gap-0.5">
        <span class={`sticky left-0 z-20 flex ${baja ? 'h-5' : 'h-8'} w-20 shrink-0 items-center truncate bg-panel text-xs font-bold ${fila.escala === 'tonica' ? 'text-turquesa' : fila.escala === 'fuera' ? 'text-white/30' : fila.oscura ? 'text-white/60' : ''}`} title={fila.nombre}>{fila.nombre}</span>
        <Hueco ancho={antes} />
        {tiempos.map((t, tiempo) => {
          if (t.compas < desde || t.compas >= hasta) return null;
          const division = divisionDe(secuencia, tiempo);
          return (
            // Cada tiempo mide según lo que dura: así la línea avanza pareja.
            <div key={tiempo} class="flex gap-0.5" style={{ flex: baseDe(ancho, t.largo) }}>
              {celdas
                .filter(c => c.tiempo === tiempo)
                .map(({ paso, largo }, i) => {
                  const casilla = casillaEn(secuencia, { pieza: fila.pieza, midi: fila.midi, paso });
                  const sigue = !!casilla && casilla.paso < paso;
                  const golpe = casilla?.fuerza ?? 1;
                  // Suave se ve apagado; el acento lleva un borde interior.
                  const marcada = !!recuadro && numero >= recuadro.filaDesde && numero <= recuadro.filaHasta && paso >= recuadro.pasoDesde && paso < recuadro.pasoHasta;
                  const elegida = !!casilla && (marcada || seleccion.includes(casilla));
                  const enSombra = sombra.some(n => n.fila === numero && n.paso < paso + largo && n.paso + n.largo > paso);
                  // Con el dedo, aquí el arrastre no debe desplazar la tira.
                  const previo = casilla?.flame ? 'relative before:absolute before:top-1 before:left-1 before:size-2 before:rounded-full before:bg-white before:ring-1 before:ring-black' : '';
                  // El redoble lleva una barra abajo: gruesa si es cerrado, corta si es a medida.
                  const barra = typeof casilla?.redoble === 'object' ? 'after:left-1 after:w-1/3 after:h-1' : casilla?.redoble === 'cerrado' ? 'after:inset-x-1 after:h-2' : 'after:inset-x-1 after:h-1';
                  const repetida = casilla?.redoble ? `relative after:absolute after:bottom-1 after:rounded-full after:bg-white after:ring-1 after:ring-black ${barra}` : '';
                  const toque = elegida || (seleccionando && !seleccion.length) ? 'touch-none' : teclas && casilla ? 'touch-pan-y' : 'touch-manipulation';
                  const fondo = elegida ? 'bg-turquesa' : casilla ? (golpe < 0.5 ? 'bg-ambar/20' : golpe < 1 ? 'bg-ambar/45' : golpe > 1 ? 'bg-ambar shadow-[inset_0_0_0_3px_white]' : 'bg-ambar') : tiempo % 2 ? 'bg-tecla-oscura' : 'bg-fondo';
                  // Fuera de la escala, las casillas vacías se apagan.
                  const apagada = fila.escala === 'fuera' && !casilla && !elegida ? 'opacity-30' : '';
                  const lugar = division === 4 || t.largo !== 12 ? `casilla ${(paso - t.desde) / 3 + 1}` : `tiempo ${t.k + 1}, ${division === 3 ? 'tresillo' : 'seisillo'} ${i + 1}`;
                  return (
                    <button
                      key={paso}
                      type="button"
                      data-paso={paso}
                      data-fila={numero}
                      // Solo una casilla entra en el orden de Tab (se marca aparte); dentro se va con flechas.
                      tabIndex={-1}
                      aria-pressed={!!casilla}
                      aria-label={`${fila.nombre}, compás ${t.compas + 1}, ${lugar}${golpe < 0.5 ? ', fantasma' : golpe < 1 ? ', suave' : golpe > 1 ? ', acento' : ''}${casilla?.flame ? ', flame' : ''}${casilla?.redoble ? `, redoble${casilla.redoble === true ? '' : casilla.redoble === 'cerrado' ? ' cerrado' : ` de ${casilla.redoble.golpes} golpes`}` : ''}`}
                      // Sobre una nota, arrastrar de lado la alarga; en el resto, desplaza la tira.
                      class={`${baja ? 'h-5' : 'h-8'} min-w-0 flex-1 scroll-mt-10 scroll-ml-24 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white rounded border border-black select-none ${fondo} ${sigue ? '-ml-0.5 rounded-l-none border-l-0' : ''} ${toque} ${previo} ${repetida} ${apagada} ${enSombra ? 'ring-2 ring-turquesa ring-inset' : ''}`}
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
        <Hueco ancho={despues} />
      </div>
    );
  }
}

export const Cuadricula = ({ secuencia, teclas, filas, fuerza = 1, flame, redoble, alCambiar, alPoner, posicion, marca, vista, fraccion, alBuscar, modo, alDividir, zoom, acorde, seleccion, seleccionando, pegando, alSeleccionar, alMover, alSoltarPegado }: Props) => {
  const gesto = useRef<{ mueve: boolean; desde: Punto; hasta: Punto } | null>(null);
  const [trazo, setTrazo] = useState<{ mueve: boolean; desde: Punto; hasta: Punto } | null>(null);
  const [cursor, setCursor] = useState<Punto | null>(null);
  // Tras arrastrar, el clic que llega no cuenta.
  const arrastrado = useRef(false);
  // El recuadro libre, como el del escritorio: se mueve sin volver a dibujar la cuadrícula.
  const lazo = useRef<HTMLDivElement>(null);
  // La casilla a la que vuelve Tab.
  const foco = useRef('');
  const pendiente = useRef('');
  useEffect(() => {
    const cuadro = marco.current!;
    const destino = cuadro.querySelector<HTMLElement>(foco.current || 'button[data-paso]') ?? cuadro.querySelector<HTMLElement>('button[data-paso]');
    const antes = cuadro.querySelector<HTMLElement>('button[data-paso][tabindex="0"]');
    if (antes && antes !== destino) antes.tabIndex = -1;
    if (destino) destino.tabIndex = 0;
    // La casilla a la que saltaron Inicio o Fin ya está dibujada.
    const esperada = pendiente.current && cuadro.querySelector<HTMLElement>(pendiente.current);
    if (esperada) {
      pendiente.current = '';
      esperada.focus();
    }
  });
  const origenLazo = useRef({ x: 0, y: 0 });
  const puntero = useRef('mouse');
  const conSombra = useRef(false);
  conSombra.current = !!pegando;
  // La nota que se está estirando, y cómo estaba todo antes de crearla.
  const arrastre = useRef<{ fila: Fila; paso: number; midis: number[]; antes: Secuencia; actual: Secuencia; puesta: boolean; movido: boolean; fuera: boolean } | null>(null);
  const tiempos = tiemposDe(secuencia);
  const compases = barras(secuencia);
  const partes = partesDe(secuencia);
  const celdas = celdasDe(secuencia);
  // La casilla donde está la línea.
  const actual = Math.max(0, celdas.findLastIndex(c => c.paso <= marca * partes + 1e-6));
  // Con seisillos todo se ensancha para que se puedan tocar.
  const ancho = Math.round((Object.values(secuencia.divisiones ?? {}).includes(6) ? 202 : 134) * zoom);
  // En pistas largas solo se dibuja lo que se ve; las cortas van enteras y se estiran a lo ancho.
  const larga = secuencia.compases > COMPASES_ENTEROS;
  const inicios = compases.reduce((lista, b) => [...lista, lista.at(-1)! + b.tiempos.reduce((n, t) => n + ((ancho + 2) * t.largo) / 12, 0)], [0]);
  const [visibles, setVisibles] = useState<[number, number]>([0, COMPASES_ENTEROS]);
  const [desde, hasta] = larga ? visibles : [0, secuencia.compases];
  const antes = Math.max(0, inicios[desde]! - 2);
  const despues = Math.max(0, inicios.at(-1)! - inicios[Math.min(hasta, secuencia.compases)]! - 2);
  const mirar = () => {
    const caja = marco.current!;
    const nuevos = tramoVisible(inicios, caja.scrollLeft - NOMBRES, caja.clientWidth);
    setVisibles(ya => (ya[0] === nuevos[0] && ya[1] === nuevos[1] ? ya : nuevos));
  };
  // Al alejar, las filas también se achican para que entren más.
  const baja = zoom < 1;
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

  useEffect(() => {
    if (!larga) return;
    mirar();
    const observador = new ResizeObserver(mirar);
    observador.observe(marco.current!);
    return () => observador.disconnect();
  }, [larga, ancho, secuencia.compases, secuencia.compas]);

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
      // Con un arrastre o la sombra, mover la tira cambiaría la casilla bajo el puntero.
      const quieta = vista === 'libre' || enRegla.current || gesto.current || conSombra.current;
      if (!quieta && vista === 'continuo') caja.scrollLeft = camaraEn(x, caja.clientWidth, fraccion);
      else if (!quieta && (x < caja.scrollLeft + 80 || x > caja.scrollLeft + caja.clientWidth - 16)) caja.scrollLeft = x - 96;
      cuadro = requestAnimationFrame(avanzar);
    };
    avanzar();
    return () => cancelAnimationFrame(cuadro);
  }, [posicion, marca, partes, vista, fraccion]);

  const pulsar = (fila: Fila, paso: number) => {
    const lugar = { pieza: fila.pieza, midi: fila.midi, paso, ...(fuerza !== 1 && { fuerza }), ...(fila.pieza && flame && { flame }), ...(fila.pieza && redoble && { redoble }) };
    const puesta = !casillaEn(secuencia, lugar);
    let nueva = alternar(secuencia, lugar);
    // Al poner con un acorde elegido entran también sus otras notas, si esas casillas están libres.
    const midis = puesta && fila.midi !== undefined ? notasDeAcorde(fila.midi, acorde).filter(midi => !casillaEn(secuencia, { midi, paso })) : [];
    for (const midi of midis.slice(1)) nueva = alternar(nueva, { ...lugar, midi });
    alCambiar(nueva);
    if (puesta) alPoner(fila);
    return { nueva, puesta, midis };
  };

  const recuadroDe = (a: Punto, b: Punto): Recuadro => {
    const ultima = celdas.find(c => c.paso === Math.max(a.paso, b.paso))!;
    return { pasoDesde: Math.min(a.paso, b.paso), pasoHasta: ultima.paso + ultima.largo, filaDesde: Math.min(a.fila, b.fila), filaHasta: Math.max(a.fila, b.fila) };
  };
  const elegidaEn = ({ paso, fila }: Punto) => seleccion.some(c => filaDe(c) === fila && c.paso <= paso && paso < c.paso + c.largo);
  // Cuánto se mueve la selección: se frena en los bordes para no perder notas.
  const salto = (desde: Punto, hasta: Punto) =>
    frenar(seleccion, hasta.paso - desde.paso, hasta.fila - desde.fila, teclas ? 'teclado' : 'bateria', partesDe({ ...secuencia, compases: COMPASES_MAXIMOS }));
  const dejar = () => {
    gesto.current = null;
    lazo.current!.hidden = true;
    setTrazo(null);
  };
  const empezar = (e: PointerEvent) => {
    arrastrado.current = false;
    puntero.current = e.pointerType;
    const punto = puntoDe(e.target as Element);
    if (!punto || e.button !== 0) return;
    // Con la sombra, el clic suelta; no se ponen notas y el dedo sigue desplazando.
    if (pegando) return e.stopPropagation();
    const conTecla = e.ctrlKey || e.metaKey;
    const mueve = !conTecla && elegidaEn(punto);
    const dibuja = conTecla || (!mueve && seleccionando && (e.pointerType === 'mouse' || !seleccion.length));
    // Una nota sin elegir se puede seguir estirando.
    if (!mueve && !dibuja && !seleccionando && teclas && (e.target as Element).getAttribute('aria-pressed') === 'true') return;
    // Fuera de la selección, el clic la quita sin poner nada.
    if (!mueve && !dibuja) return seleccion.length || seleccionando ? e.stopPropagation() : undefined;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const base = e.currentTarget as Element;
    const { left, top } = base.getBoundingClientRect();
    origenLazo.current = { x: e.clientX - left, y: e.clientY - top };
    gesto.current = { mueve, desde: punto, hasta: punto };
    setTrazo(gesto.current);
  };
  const seguir = (e: PointerEvent) => {
    if (!gesto.current && !pegando) return;
    if (pegando) return setCursor(puntoDe(document.elementFromPoint(e.clientX, e.clientY)) ?? null);
    const caja = marco.current!;
    const { left, right } = caja.getBoundingClientRect();
    // shortcut: solo avanza mientras el puntero se mueve; si molesta, repetirlo con un intervalo.
    // Solo tras cambiar de casilla: un toque tembloroso no debe correr la tira.
    if (arrastrado.current && e.clientX > right - 32) caja.scrollLeft += 24;
    else if (arrastrado.current && e.clientX < left + 112) caja.scrollLeft -= 24;
    if (!gesto.current!.mueve) {
      const base = (e.currentTarget as Element).getBoundingClientRect();
      const x = Math.min(base.width, Math.max(0, e.clientX - base.left));
      const y = Math.min(base.height, Math.max(0, e.clientY - base.top));
      const { x: x0, y: y0 } = origenLazo.current;
      Object.assign(lazo.current!.style, { left: `${Math.min(x, x0)}px`, top: `${Math.min(y, y0)}px`, width: `${Math.abs(x - x0)}px`, height: `${Math.abs(y - y0)}px` });
      lazo.current!.hidden = false;
    }
    const punto = puntoDe(document.elementFromPoint(e.clientX, e.clientY));
    if (!punto || (punto.paso === gesto.current!.hasta.paso && punto.fila === gesto.current!.hasta.fila)) return;
    arrastrado.current = true;
    gesto.current = { ...gesto.current!, hasta: punto };
    setTrazo(gesto.current);
  };
  const terminar = (e: PointerEvent) => {
    const g = gesto.current;
    if (!g) return;
    dejar();
    const { left, right, top, bottom } = marco.current!.getBoundingClientRect();
    const dentro = e.clientX >= left && e.clientX <= right && e.clientY >= top && e.clientY <= bottom;
    // Entre casillas vale la última que marcó la sombra. Soltar fuera de la cuadrícula no cambia nada.
    const punto = puntoDe(document.elementFromPoint(e.clientX, e.clientY)) ?? (dentro ? g.hasta : undefined);
    if (!punto) return;
    if (!g.mueve) {
      // El clic posterior no debe quitar lo recién elegido.
      arrastrado.current = true;
      return alSeleccionar(recuadroDe(g.desde, punto));
    }
    const { dPaso, dFila } = salto(g.desde, punto);
    if (dPaso || dFila) alMover(dPaso, dFila);
  };
  const pulsarMarco = (e: MouseEvent) => {
    if (arrastrado.current) {
      arrastrado.current = false;
      return e.stopPropagation();
    }
    const punto = puntoDe(e.target as Element);
    if (!punto) return;
    if (pegando) {
      e.stopPropagation();
      setCursor(null);
      return alSoltarPegado(punto.paso, punto.fila);
    }
    if (!seleccion.length && !seleccionando) return;
    e.stopPropagation();
    if (seleccion.length && !elegidaEn(punto)) alSeleccionar(null);
  };

  // A medio arrastre, Escape lo anula y las demás teclas no actúan.
  useEffect(() => {
    if (!trazo) return;
    const frenar = (e: KeyboardEvent) => {
      if (!['Escape', 'Delete', 'Backspace'].includes(e.key) && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === 'Escape') dejar();
    };
    window.addEventListener('keydown', frenar, true);
    return () => window.removeEventListener('keydown', frenar, true);
  }, [!!trazo]);

  const movido = trazo?.mueve ? salto(trazo.desde, trazo.hasta) : undefined;
  // Clic derecho borra, como en FL Studio. En táctil, mantener pulsado también lo dispara: no borra.
  const menu = (e: MouseEvent) => {
    const punto = puntoDe(e.target as Element);
    if (!punto || puntero.current !== 'mouse' || e.ctrlKey) return;
    e.preventDefault();
    const nota = secuencia.casillas.find(c => filaDe(c) === punto.fila && c.paso <= punto.paso && punto.paso < c.paso + c.largo);
    if (nota && !gesto.current && !pegando) alCambiar(quitar(secuencia, [nota]));
  };

  const sombra: Sombra[] = pegando
    ? cursor
      ? pegando.notas.map(n => ({ paso: cursor.paso + n.dPaso, fila: cursor.fila + n.dFila, largo: n.largo }))
      : []
    : movido
      ? seleccion.map(c => ({ paso: c.paso + movido.dPaso, fila: filaDe(c) + movido.dFila, largo: c.largo }))
      : [];
  const recuadro = trazo && !trazo.mueve ? recuadroDe(trazo.desde, trazo.hasta) : undefined;

  acciones.current = {
    abajo: (e, fila, paso) => {
      atendido.current = false;
      if (!teclas || e.button !== 0) return;
      const casilla = casillaEn(secuencia, { midi: fila.midi, paso });
      // Con el dedo, una casilla vacía espera al clic: así se puede desplazar.
      if (!casilla && e.pointerType !== 'mouse') return;
      atendido.current = true;
      const { nueva, puesta, midis } = casilla ? { nueva: secuencia, puesta: false, midis: [] } : pulsar(fila, paso);
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      arrastre.current = { fila, paso: casilla?.paso ?? paso, midis: midis.length ? midis : [fila.midi!], antes: secuencia, actual: nueva, puesta, movido: false, fuera: seleccion.length > 0 };
    },
    mover: e => {
      const a = arrastre.current;
      if (!a) return;
      const hasta = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-paso]')?.dataset.paso;
      if (hasta === undefined || (!a.movido && Number(hasta) === a.paso)) return;
      // Estirar una nota recién puesta, o seguir estirando, es el mismo gesto.
      const sigue = a.puesta || a.movido;
      a.movido = true;
      for (const midi of a.midis) a.actual = alargar(a.actual, { midi, paso: a.paso }, Number(hasta));
      alCambiar(a.actual, sigue);
    },
    soltar: () => {
      const a = arrastre.current;
      arrastre.current = null;
      // Tocar una nota sin arrastrar la quita; con una selección, solo la deja.
      if (a?.fuera && !a.movido) return alSeleccionar(null);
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
      // Con una selección, las flechas la cambian entera desde el editor.
      if (!teclas || !e.shiftKey || seleccion.length || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || !casilla) return;
      e.preventDefault();
      alCambiar(estirar(secuencia, [casilla], e.key === 'ArrowRight' ? 1 : -1).secuencia);
    },
  };

  const casillaDe = (fila: number | string, paso: number | string) => `button[data-fila="${fila}"][data-paso="${paso}"]`;

  const enfocar = (e: FocusEvent) => {
    const { fila, paso } = (e.target as HTMLElement).dataset;
    if (fila === undefined || paso === undefined) return;
    foco.current = casillaDe(fila, paso);
    const antes = marco.current!.querySelector<HTMLElement>('button[data-paso][tabindex="0"]');
    if (antes) antes.tabIndex = -1;
    (e.target as HTMLElement).tabIndex = 0;
  };

  const recorrer = (e: KeyboardEvent) => {
    const { fila, paso } = (e.target as HTMLElement).dataset;
    if (fila === undefined || paso === undefined || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = filas.findIndex(f => filaDe(f) === Number(fila));
    const j = celdas.findIndex(x => x.paso === Number(paso));
    const destino = { ArrowUp: [i - 1, j], ArrowDown: [i + 1, j], ArrowLeft: [i, j - 1], ArrowRight: [i, j + 1], Home: [i, 0], End: [i, celdas.length - 1] }[e.key];
    if (!destino) return;
    e.preventDefault();
    const [a, b] = destino as [number, number];
    if (!filas[a] || !celdas[b]) return;
    const selector = casillaDe(filaDe(filas[a]), celdas[b].paso);
    const casilla = marco.current!.querySelector<HTMLElement>(selector);
    if (casilla) return casilla.focus();
    // Inicio y Fin caen fuera de lo dibujado: primero se lleva la tira allí.
    pendiente.current = selector;
    marco.current!.scrollLeft = b ? marco.current!.scrollWidth : 0;
    mirar();
  };

  return (
    <div ref={marco} onScroll={larga ? mirar : undefined} onFocusCapture={enfocar} onKeyDown={recorrer} class="overflow-x-auto pb-2 corto:min-h-32 corto:flex-1 corto:overflow-y-auto corto:pb-0" role="group" aria-label="Cuadrícula">
      <div
        class="relative flex w-max min-w-full flex-col gap-0.5 overflow-x-clip"
        onPointerDownCapture={empezar}
        onPointerMove={seguir}
        onPointerUp={terminar}
        onPointerCancel={dejar}
        onClickCapture={pulsarMarco}
        onContextMenu={menu}
      >
        <div
          role="slider"
          tabIndex={0}
          aria-label="Posición de reproducción"
          aria-valuemin={1}
          aria-valuemax={celdas.length}
          aria-valuenow={actual + 1}
          aria-valuetext={`Compás ${compases.findLastIndex(b => b.inicio <= celdas[actual]!.paso) + 1}, tiempo ${compases.findLast(b => b.inicio <= celdas[actual]!.paso)!.tiempos.findLastIndex(t => t.inicio <= celdas[actual]!.paso) + 1}${modo ? '. Enter cambia la división' : ''}`}
          class={`flex h-8 cursor-pointer touch-none items-center gap-0.5 text-xs text-white/70 select-none corto:sticky corto:top-0 corto:z-30 corto:shrink-0 ${modo ? 'bg-turquesa/15' : 'corto:bg-panel'}`}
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
        {teclas && <FranjaPedal secuencia={secuencia} alCambiar={alCambiar} />}
        {filas.map(fila => (
          <FilaCasillas
            key={fila.clave}
            fila={fila}
            firma={
              secuencia.casillas.filter(c => c.pieza === fila.pieza && c.midi === fila.midi).map(c => `${c.paso}:${c.largo}:${c.fuerza}:${c.flame}:${JSON.stringify(c.redoble)}:${seleccion.includes(c)}`).join() +
              JSON.stringify([
                secuencia.compases,
                secuencia.divisiones,
                secuencia.compas,
                fila.escala,
                sombra.filter(n => n.fila === filaDe(fila)),
                recuadro && filaDe(fila) >= recuadro.filaDesde && filaDe(fila) <= recuadro.filaHasta && [recuadro.pasoDesde, recuadro.pasoHasta],
                seleccionando,
                seleccion.length > 0,
              ])
            }
            seleccion={seleccion}
            sombra={sombra}
            recuadro={recuadro}
            seleccionando={seleccionando}
            desde={desde}
            hasta={hasta}
            antes={antes}
            despues={despues}
            ancho={ancho}
            baja={baja}
            teclas={teclas}
            secuencia={secuencia}
            acciones={acciones}
          />
        ))}
        <div ref={lazo} hidden class="pointer-events-none absolute z-20 border border-teal-800 bg-turquesa/40" aria-hidden="true" />
        <div ref={area} class="pointer-events-none absolute inset-y-0 right-0 left-[5.125rem] z-10" aria-hidden="true">
          <div ref={linea} class="absolute inset-y-0 w-0.5 bg-rosa">
            <div class="absolute top-0 -left-1 size-2.5 rounded-full bg-rosa" />
          </div>
        </div>
      </div>
    </div>
  );
};
