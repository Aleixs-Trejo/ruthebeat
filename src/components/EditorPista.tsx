import { ChevronsRight, Eraser, Hand, LoaderCircle, LocateFixed, Metronome, Minus, Music, ZoomIn, ZoomOut, Ruler, SlidersHorizontal, Pause, Play, Plus, Redo2, Repeat, Settings2, Undo2, X, Check } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { activarAudio } from '../audio/motor';
import { cargarMuestras, fijarKit, tocar } from '../audio/bateria';
import { iniciarClics } from '../audio/pista';
import { prepararBucle, sonarDesde, sonarNota } from '../audio/bucle';
import { clicsDe, clicsEnBucle } from '../lib/cancion';
import { KITS, leerKit, PIEZAS } from '../lib/bateria';
import { leerEfectos, type EstadoEfectos } from '../lib/efectos';
import { escribirBorrador, leerBorrador } from '../lib/borrador';
import { crearHistorial, deshacer, iguales, registrar, rehacer } from '../lib/historial';
import { INSTRUMENTO_INICIAL, INSTRUMENTOS, leerInstrumento, octavaDe } from '../lib/instrumentos';
import { patronesPara, ponerPatron, type Patron } from '../lib/patrones';
import { ACORDES, type IdAcorde } from '../lib/acordes';
import { ESCALAS, lugarEnEscala, type IdEscala } from '../lib/escalas';
import { nombreNota } from '../lib/piano';
import type { Pista } from '../lib/proyecto';
import { casillasFuera, partesDe, tiemposDe, COMPASES_MAXIMOS, compasesEscritos, copiarCompases, dividir, fijarCompases, FUERZAS, limpiarCompases, secuenciaVacia, type Casilla, type Division, type Secuencia, MEDIDA, type Medida } from '../lib/secuencia';
import type { Vista } from '../lib/vista';
import { confirmar } from '../stores/confirmacion';
import { $proyecto, detener, guardarSecuencia } from '../stores/estudio';
import { avisar } from '../stores/toast';
import { Cuadricula, type Fila } from './Cuadricula';
import { BOTON, BOTON_ICONO, VENTANA } from './estilos';
import { abarcar, conGolpe, copiar, enRecuadro, filaDe, pegar, quitar, todo, type Portapapeles, type Recuadro } from '../lib/seleccion';
import { Atajos, ID_ATAJOS } from './Atajos';
import { PanelEfectos } from './PanelEfectos';
import { Pestanas } from './Pestanas';
import { VentanaTramo } from './VentanaTramo';

const filasDe = (bateria: boolean, octava: number, octavas: number, tonica: number, escala: IdEscala | ''): Fila[] =>
  bateria
    ? PIEZAS.map(p => ({ clave: p.id, nombre: p.nombre, pieza: p.id }))
    : // De Si a Do: lo agudo arriba.
      Array.from({ length: 12 * octavas }, (_, i) => {
        const midi = (octava + octavas) * 12 + 11 - i;
        const nombre = nombreNota(midi);
        return { clave: nombre, nombre, midi, oscura: nombre.includes('#'), ...(escala && { escala: lugarEnEscala(midi, tonica, escala) }) };
      });

// Lo copiado se conserva al abrir otra pista del mismo tipo.
const copiado: Partial<Record<'teclado' | 'bateria', Portapapeles>> = {};

const MODOS: { valor: Division | null; nombre: string }[] = [
  { valor: null, nombre: 'Mover línea' },
  { valor: 4, nombre: 'Semicorcheas' },
  { valor: 3, nombre: 'Tresillo' },
  { valor: 6, nombre: 'Seisillo' },
];

const PESTANAS = [
  { id: 'notas' as const, nombre: 'Notas', Icono: Music },
  { id: 'compases' as const, nombre: 'Compases', Icono: Ruler },
  { id: 'sonido' as const, nombre: 'Sonido', Icono: SlidersHorizontal },
];

const ZOOMS = [0.5, 0.75, 1, 1.5, 2];

const SELECTOR = 'min-h-10 min-w-0 cursor-pointer rounded-md border border-black bg-turquesa px-2 font-bold text-fondo';

// La pista llega sin guardar si es nueva: solo existe al pulsar Guardar.
const VISTAS: { valor: Vista; nombre: string; Icono: typeof Check }[] = [
  { valor: 'saltos', nombre: 'Seguir por saltos', Icono: ChevronsRight },
  { valor: 'continuo', nombre: 'Seguir continuo', Icono: LocateFixed },
  { valor: 'libre', nombre: 'Moverme libre', Icono: Hand },
];

export const EditorPista = ({ pista, nueva, bpm, swing, marcaInicial = 0, alCerrar }: { pista: Pista; nueva: boolean; bpm: number; swing: number; marcaInicial?: number; alCerrar: () => void }) => {
  const [inicial] = useState(() => ({ ...pista, secuencia: pista.secuencia ?? secuenciaVacia(), efectos: leerEfectos(JSON.stringify(pista.efectos ?? null)) }));
  // Las pistas nuevas cambian de id cada vez: su borrador va por proyecto y tipo.
  const [clave] = useState(() => `ruthebeat:borrador:${nueva ? `${$proyecto.get()!.id}:${pista.origen}` : pista.id}`);
  const [recuperado] = useState(() => {
    try {
      return leerBorrador(localStorage.getItem(clave), inicial);
    } catch {
      return null;
    }
  });
  const [historial, setHistorial] = useState(() => {
    const limpio = crearHistorial(inicial);
    // Como un cambio más: deshacer vuelve a lo guardado.
    return recuperado ? registrar(limpio, recuperado, false) : limpio;
  });
  const borrador = historial.actual;
  // Las perillas mandan muchos cambios seguidos: cuentan como uno.
  const ultimoEfecto = useRef(0);
  const [octava, setOctava] = useState(() => {
    const primera = inicial.secuencia.casillas.find(c => c.midi)?.midi;
    return primera ? Math.min(7, Math.max(1, Math.floor(primera / 12) - 1)) : octavaDe(inicial.instrumento);
  });
  const [octavas, setOctavas] = useState(1);
  const [escala, setEscala] = useState<IdEscala | ''>('');
  const [tonica, setTonica] = useState(0);
  // La de arriba no puede salirse del piano.
  const grave = Math.min(octava, 8 - octavas);
  const [escuchando, setEscuchando] = useState(false);
  // En pistas largas el audio nuevo tarda: se avisa en el mismo botón.
  const [generando, setGenerando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  // casillas: el largo del bucle que suena.
  const sonando = useRef<(ReturnType<typeof sonarDesde> & { casillas: number }) | undefined>(undefined);
  // El último audio generado y con qué se generó.
  const generado = useRef<{ clave: unknown[]; bucle: Awaited<ReturnType<typeof prepararBucle>> } | undefined>(undefined);
  const [posicion, setPosicion] = useState<() => number>();
  // Casilla desde la que seguirá (puede ir a medias): así no se mueve al cambiar el largo.
  const [marca, setMarca] = useState(() => marcaInicial * partesDe(inicial.secuencia));
  const cabeza = useRef(marca);
  const [salto, setSalto] = useState(0);
  const [fuerza, setFuerza] = useState(1);
  const [flame, setFlame] = useState(false);
  const [redoble, setRedoble] = useState(false);
  const [tipoRedoble, setTipoRedoble] = useState<NonNullable<Casilla['redoble']>>(true);
  // Se recuerda aunque se cambie de tipo.
  const [medida, setMedida] = useState<Medida>({ golpes: 3, acento: 50 });
  const [metronomo, setMetronomo] = useState(false);
  const [vista, setVista] = useState<Vista>('saltos');
  const [zoom, setZoom] = useState(ZOOMS.indexOf(1));
  const [acorde, setAcorde] = useState<IdAcorde | ''>('');
  // En seguimiento continuo: 0 deja la línea a la izquierda y 100 a la derecha.
  const [lugar, setLugar] = useState(50);
  const [modo, setModo] = useState<Division | null>(null);
  const bateria = pista.origen === 'bateria';
  const origen = bateria ? 'bateria' : 'teclado';
  const { secuencia } = borrador;
  const [elegido, setElegido] = useState<{ recuadro: Recuadro; notas: Casilla[] } | null>(null);
  const [seleccionando, setSeleccionando] = useState(false);
  const [pestana, setPestana] = useState<(typeof PESTANAS)[number]['id']>('notas');
  const [pegando, setPegando] = useState<Portapapeles>();
  // Solo cuenta con el teléfono girado: ahí lo demás se oculta para dejar la cuadrícula.
  const [herramientas, setHerramientas] = useState(false);
  const plegado = herramientas ? '' : 'corto:hidden';
  // Deshacer o limpiar pueden haber quitado notas elegidas.
  const seleccion = elegido?.notas.filter(n => secuencia.casillas.includes(n)) ?? [];
  const casillas = partesDe(secuencia);
  const cambiar = (cambio: Partial<typeof inicial>, sigue = false) => {
    const perilla = !!cambio.efectos && Date.now() - ultimoEfecto.current < 800;
    ultimoEfecto.current = cambio.efectos ? Date.now() : 0;
    setHistorial(h => registrar(h, { ...h.actual, ...cambio }, sigue || perilla));
  };
  // El nombre tiene su propio deshacer en el campo: no entra en el historial.
  const renombrar = (nombre: string) => setHistorial(h => ({ ...h, actual: { ...h.actual, nombre } }));
  const recorrer = (paso: typeof deshacer) => {
    ultimoEfecto.current = 0;
    setHistorial(h => {
      const nuevo = paso(h);
      return nuevo === h ? h : { ...nuevo, actual: { ...nuevo.actual, nombre: h.actual.nombre } };
    });
  };

  const callar = () => {
    sonando.current?.detener();
    sonando.current = undefined;
    setPosicion(undefined);
  };

  const anotar = (donde: number) => {
    cabeza.current = donde;
    setMarca(donde);
  };

  const pausar = () => {
    if (sonando.current) anotar(sonando.current.posicion() * sonando.current.casillas);
    callar();
    setEscuchando(false);
  };

  const buscar = (fraccion: number) => {
    const donde = fraccion * casillas;
    if (donde === cabeza.current && !sonando.current) return;
    callar();
    anotar(donde);
    setSalto(n => n + 1);
  };

  useEffect(() => {
    detener();
    dialogo.current!.showModal();
    if (bateria) cargarMuestras().catch(() => avisar('No se pudieron cargar los sonidos.'));
    return () => sonando.current?.detener();
  }, []);

  useEffect(() => {
    if (bateria) fijarKit(KITS.find(k => k.id === borrador.kit) ?? KITS[0]!);
  }, [borrador.kit]);

  // Cada cambio rehace el audio y sigue por donde iba; se espera a que dejes de marcar.
  useEffect(() => {
    if (!escuchando) return;
    const clave = [secuencia, borrador.efectos, borrador.instrumento, borrador.kit];
    const listo = generado.current?.clave.every((v, i) => v === clave[i]) ? generado.current.bucle : undefined;
    let vigente = true;
    setGenerando(!listo);
    const espera = setTimeout(
      async () => {
        try {
          const bucle = listo ?? (await prepararBucle(borrador, bpm, swing, () => vigente));
          generado.current = { clave, bucle };
          if (!vigente) return;
          if (sonando.current) anotar(sonando.current.posicion() * sonando.current.casillas);
          callar();
          sonando.current = { ...sonarDesde(bucle, (cabeza.current % casillas) / casillas), casillas };
          setPosicion(() => sonando.current!.posicion);
          setGenerando(false);
        } catch {
          if (!vigente) return;
          pausar();
          avisar('No se pudo generar el audio.');
        }
      },
      listo ? 0 : 300,
    );
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [escuchando, salto, secuencia, borrador.efectos, borrador.instrumento, borrador.kit]);

  // La vuelta mide tiempos enteros: el clic no se descuadra al repetir.
  useEffect(() => {
    if (!metronomo || !posicion) return;
    const clics = clicsDe(secuencia, bpm);
    const vuelta = (partesDe(secuencia) * 5) / bpm;
    return iniciarClics((desde, hasta) => clicsEnBucle(clics, vuelta, desde, hasta), sonando.current!.ancla);
  }, [metronomo, posicion]);

  const guardarBorrador = () => {
    // Sin sitio o en modo privado no hay borrador; el aviso al salir sigue protegiendo.
    try {
      if (iguales(borrador, inicial)) localStorage.removeItem(clave);
      else localStorage.setItem(clave, escribirBorrador(inicial, borrador));
    } catch {}
  };

  // Borrador automático: 300 ms después del último cambio, o ya si se cierra la pestaña.
  useEffect(() => {
    const reloj = setTimeout(guardarBorrador, 300);
    window.addEventListener('pagehide', guardarBorrador);
    return () => {
      clearTimeout(reloj);
      window.removeEventListener('pagehide', guardarBorrador);
    };
  }, [borrador]);

  useEffect(() => {
    if (recuperado) avisar('Se recuperaron los cambios que no guardaste.');
  }, []);

  // Al guardar o descartar, el borrador sobra.
  const cerrar = () => {
    try {
      localStorage.removeItem(clave);
    } catch {}
    alCerrar();
  };

  const cancelar = async () => {
    if (guardando) return;
    if (!iguales(borrador, inicial) && !(await confirmar('¿Descartar los cambios?', 'Descartar'))) return;
    cerrar();
  };

  const guardar = async () => {
    pausar();
    setGuardando(true);
    const sinCambios = !nueva && iguales(borrador, inicial);
    const hecho = sinCambios || (await guardarSecuencia({ ...borrador, nombre: borrador.nombre.trim() || pista.nombre }));
    setGuardando(false);
    if (hecho) cerrar();
  };

  const cambiarCompases = async (compases: number) => {
    if (casillasFuera(secuencia, compases) && !(await confirmar('Se quitarán las notas de los compases que sobran.', 'Quitar'))) return false;
    cambiar({ secuencia: fijarCompases(secuencia, compases) });
    return true;
  };

  const repetir = async (desde: number, hasta: number, veces: number) => {
    const copia = copiarCompases(secuencia, desde, hasta, veces);
    if (copia.secuencia === secuencia) return avisar(`La pista admite ${COMPASES_MAXIMOS} compases.`);
    const avisos = [copia.pisa && 'Se reemplazarán las notas de los compases siguientes.', copia.recorta && 'Parte de la copia no cabe en un compás más corto.'].filter(Boolean);
    if (avisos.length && !(await confirmar(avisos.join(' '), 'Copiar'))) return;
    cambiar({ secuencia: copia.secuencia });
  };

  const aplicarDivision = async (desde: number, hasta: number) => {
    const cambio = dividir(secuencia, desde, hasta, modo!);
    if (cambio.secuencia === secuencia) {
      if (tiemposDe(secuencia).slice(desde, hasta + 1).every(t => t.largo !== 12)) avisar('En 6/8 y 12/8 los tiempos van en semicorcheas.');
      return;
    }
    if (cambio.pierde && !(await confirmar('Algunas notas caen en la misma casilla y se perderán.', 'Cambiar'))) return;
    cambiar({ secuencia: cambio.secuencia });
  };

  const usarPatron = async (patron: Patron) => {
    const puesto = ponerPatron(secuencia, patron);
    if (puesto.reemplaza && !(await confirmar('Se reemplazarán las notas de los compases del patrón.', 'Reemplazar'))) return;
    cambiar({ secuencia: puesto.secuencia });
  };

  const alternarEscucha = () => (escuchando ? pausar() : setEscuchando(true));

  const seleccionar = (recuadro: Recuadro | null | undefined) => {
    const notas = recuadro ? enRecuadro(secuencia, recuadro) : [];
    setElegido(notas.length ? { recuadro: abarcar(recuadro!, notas), notas } : null);
  };
  // Lo copiado vive fuera del componente: hay que redibujar para habilitar «Pegar».
  const [, redibujar] = useState(0);
  const copia = () => {
    if (!seleccion.length) return;
    copiado[origen] = copiar(seleccion, elegido!.recuadro);
    redibujar(n => n + 1);
  };
  const borrar = () => {
    if (!seleccion.length) return;
    cambiar({ secuencia: quitar(secuencia, seleccion) });
    setElegido(null);
  };
  const cortar = () => {
    copia();
    borrar();
  };
  const empezarPegado = () => copiado[origen] && setPegando(copiado[origen]);

  // Pega, deja elegido lo pegado y avisa lo que no quedó igual.
  const colocar = (sobre: Secuencia, que: Portapapeles, paso: number, fila: number) => {
    const hecho = pegar(sobre, que, paso, fila, origen);
    const avisos = [hecho.descarta && 'Parte de lo pegado no cabía y se descartó.', hecho.pierde && 'Algunas notas caían en la misma casilla y se perdieron.', hecho.ajusta && 'Algunas notas se ajustaron a la casilla más cercana.'].filter(Boolean);
    if (avisos.length) avisar(avisos.join(' '));
    if (!hecho.pegadas.length) return;
    cambiar({ secuencia: hecho.secuencia });
    const filaHasta = Math.max(...hecho.pegadas.map(filaDe));
    setElegido({ recuadro: { pasoDesde: paso, pasoHasta: paso + que.ancho, filaDesde: fila, filaHasta }, notas: hecho.pegadas });
  };
  const duplicar = () => {
    if (!seleccion.length) return;
    const { recuadro } = elegido!;
    colocar(secuencia, copiar(seleccion, recuadro), recuadro.pasoHasta, recuadro.filaDesde);
  };
  const mover = (dPaso: number, dFila: number) => {
    if (!seleccion.length) return;
    const { recuadro } = elegido!;
    colocar(quitar(secuencia, seleccion), copiar(seleccion, recuadro), recuadro.pasoDesde + dPaso, recuadro.filaDesde + dFila);
  };

  const elegirRedoble = (tipo: NonNullable<Casilla['redoble']>) => {
    if (typeof tipo === 'object') setMedida(tipo);
    setTipoRedoble(tipo);
    golpear({ redoble: tipo });
  };

  // La fuerza, el flame y el redoble valen para lo que se ponga y para lo ya seleccionado.
  const golpear = (cambio: Pick<Casilla, 'fuerza' | 'flame' | 'redoble'>) => {
    if (!seleccion.length) return;
    const hecho = conGolpe(secuencia, seleccion, cambio);
    cambiar({ secuencia: hecho.secuencia });
    setElegido({ recuadro: elegido!.recuadro, notas: hecho.notas });
  };

  // Escape: primero el pegado, luego la selección y recién después el editor.
  // Recargar o cerrar la pestaña no pasa por «Cancelar»: sin esto se pierde lo escrito.
  const pendiente = !iguales(borrador, inicial);
  useEffect(() => {
    if (!pendiente) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [pendiente]);

  const salir = () => {
    if (pegando) return setPegando(undefined);
    if (seleccion.length) return setElegido(null);
    void cancelar();
  };

  const conControl: Record<string, () => unknown> = { a: () => seleccionar(todo(secuencia)), c: copia, x: cortar, v: empezarPegado, b: duplicar };

  const atajos = useRef<(e: KeyboardEvent) => void>(undefined);
  atajos.current = e => {
    const destino = e.target as Element;
    // Con otra ventana abierta encima, o escribiendo, las teclas son de ahí.
    const otra = destino.closest('dialog') ?? dialogo.current;
    if (guardando || otra !== dialogo.current || destino.matches('input, select, textarea')) return;
    const tecla = e.key.toLowerCase();
    if (e.type === 'keydown' && e.key === '?') {
      e.preventDefault();
      document.getElementById(ID_ATAJOS)?.togglePopover();
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat && e.type === 'keydown') alternarEscucha();
    } else if (e.type === 'keydown' && (e.ctrlKey || e.metaKey) && (tecla === 'z' || tecla === 'y')) {
      e.preventDefault();
      recorrer(tecla === 'y' || e.shiftKey ? rehacer : deshacer);
    } else if (e.type === 'keydown' && (e.ctrlKey || e.metaKey) && Object.hasOwn(conControl, tecla)) {
      e.preventDefault();
      if (!e.repeat) conControl[tecla]!();
    } else if (e.type === 'keydown' && (e.key === 'Delete' || e.key === 'Backspace') && seleccion.length) {
      e.preventDefault();
      borrar();
    }
  };

  // En la ventana: el foco puede quedar en el fondo. keyup evita que el espacio pulse además el botón enfocado.
  useEffect(() => {
    const oir = (e: KeyboardEvent) => atajos.current!(e);
    window.addEventListener('keydown', oir);
    window.addEventListener('keyup', oir);
    return () => {
      window.removeEventListener('keydown', oir);
      window.removeEventListener('keyup', oir);
    };
  }, []);

  const flecha = `${BOTON_ICONO} bg-tecla-clara text-fondo`;

  const cambiarPestana = (nueva: (typeof PESTANAS)[number]['id']) => {
    // Un modo activado en una pestaña que ya no se ve confundiría.
    setModo(null);
    setElegido(null);
    setSeleccionando(false);
    setPegando(undefined);
    setPestana(nueva);
  };

  return (
    <dialog
      ref={dialogo}
      aria-label="Editor de pista"
      class={`${VENTANA} corto:m-0 corto:h-dvh corto:max-h-none corto:w-screen corto:max-w-none corto:rounded-none corto:border-0 corto:p-1`}
      onCancel={e => {
        e.preventDefault();
        salir();
      }}
      onKeyDown={e => {
        // Escape dentro del panel de efectos cierra solo el panel.
        if (e.key !== 'Escape' || (e.target as Element).closest('dialog') !== dialogo.current) return;
        e.preventDefault();
        const ayuda = document.getElementById(ID_ATAJOS)!;
        if (ayuda.matches(':popover-open')) return ayuda.hidePopover();
        salir();
      }}
      // El navegador puede cerrarlo sin preguntar (Atrás en Android): se reabre y se pregunta.
      onClose={() => {
        dialogo.current!.showModal();
        void cancelar();
      }}
    >
      <div class="flex flex-col gap-3 corto:h-full corto:gap-1" inert={guardando}>
        <input
          type="text"
          aria-label="Nombre de la pista"
          maxLength={40}
          autoComplete="off"
          class={`min-h-10 w-full shrink-0 rounded-md border border-black bg-fondo px-2 text-base font-bold ${plegado}`}
          value={borrador.nombre}
          onInput={e => renombrar(e.currentTarget.value)}
        />

        <div class="sticky -top-3 z-30 flex justify-between gap-1 bg-panel py-2 sm:gap-2 corto:-top-1 corto:py-1 [@media(min-height:500px)]:-top-6">
          <div class="flex min-w-0 flex-wrap gap-1 py-0.5 sm:gap-2">
            <button type="button" class={`${BOTON} justify-center bg-turquesa text-fondo !px-2.5 sm:!px-3 sm:min-w-36`} title="Barra espaciadora" onClick={alternarEscucha}>
              {!escuchando ? <Play aria-hidden="true" size={18} /> : generando ? <LoaderCircle aria-hidden="true" size={18} class="animate-spin motion-reduce:animate-none" /> : <Pause aria-hidden="true" size={18} />}
              <span class="sr-only sm:not-sr-only">{!escuchando ? 'Escuchar' : generando ? 'Generando…' : 'Pausar'}</span>
            </button>
            <button
              type="button"
              class={`${BOTON_ICONO} ${metronomo ? 'bg-turquesa text-fondo' : 'bg-fondo text-white'}`}
              aria-label="Metrónomo"
              title="Metrónomo"
              aria-pressed={metronomo}
              onClick={() => {
                void activarAudio();
                setMetronomo(!metronomo);
              }}
            >
              <Metronome aria-hidden="true" size={18} />
            </button>
            {/* En el teléfono, un solo botón que rota: los tres no entran en la fila. */}
            {(() => {
              const actual = VISTAS.findIndex(v => v.valor === vista);
              const { nombre, Icono } = VISTAS[actual]!;
              return (
                <button type="button" class={`${BOTON_ICONO} bg-turquesa text-fondo sm:hidden`} aria-label={`${nombre}. Cambiar vista`} title={nombre} onClick={() => setVista(VISTAS[(actual + 1) % VISTAS.length]!.valor)}>
                  <Icono aria-hidden="true" size={18} />
                </button>
              );
            })()}
            <div role="group" aria-label="Vista al escuchar" class="hidden gap-0.5 sm:flex">
              {VISTAS.map(({ valor, nombre, Icono }) => (
                <button key={nombre} type="button" class={`${BOTON_ICONO} ${vista === valor ? 'bg-turquesa text-fondo' : 'bg-fondo text-white'}`} aria-label={nombre} title={nombre} aria-pressed={vista === valor} onClick={() => setVista(valor)}>
                  <Icono aria-hidden="true" size={18} />
                </button>
              ))}
            </div>
            {vista === 'continuo' && (
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                class="h-10 w-24 cursor-pointer accent-turquesa"
                aria-label="Posición de la línea en la pantalla"
                title="Dónde queda la línea: izquierda, centro o derecha"
                value={lugar}
                onInput={e => setLugar(Number(e.currentTarget.value))}
              />
            )}
            <div class="hidden sm:contents corto:hidden">
              <Atajos />
            </div>
            <button type="button" class={flecha} aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={!historial.pasado.length} onClick={() => recorrer(deshacer)}>
              <Undo2 aria-hidden="true" size={18} />
            </button>
            <button type="button" class={flecha} aria-label="Rehacer" title="Rehacer (Ctrl+Y)" disabled={!historial.futuro.length} onClick={() => recorrer(rehacer)}>
              <Redo2 aria-hidden="true" size={18} />
            </button>
            <button
              type="button"
              class={`${BOTON_ICONO} hidden corto:flex ${herramientas ? 'bg-turquesa text-fondo' : 'bg-fondo text-white'}`}
              aria-label="Herramientas"
              title="Herramientas"
              aria-expanded={herramientas}
              onClick={() => setHerramientas(!herramientas)}
            >
              <Settings2 aria-hidden="true" size={18} />
            </button>
          </div>
          <div class="flex shrink-0 gap-1 self-start py-0.5 sm:gap-2">
            <button type="button" class={`${BOTON} bg-tecla-clara text-fondo !px-2.5 sm:!px-3`} aria-label="Cancelar" title="Cancelar" disabled={guardando} onClick={cancelar}>
              <X aria-hidden="true" size={18} class="sm:hidden" />
              <span class="hidden sm:inline">Cancelar</span>
            </button>
            <button type="button" class={`${BOTON} bg-ambar text-fondo !px-2.5 sm:!px-3`} aria-label="Guardar" title="Guardar" disabled={guardando} onClick={guardar}>
              {guardando ? <LoaderCircle aria-hidden="true" size={18} class="animate-spin motion-reduce:animate-none sm:hidden" /> : <Check aria-hidden="true" size={18} class="sm:hidden" />}
              <span class="hidden sm:inline">{guardando ? 'Preparando…' : 'Guardar'}</span>
            </button>
          </div>
        </div>

        <div class={plegado}>
          <Pestanas etiqueta="Herramientas" pestanas={PESTANAS} activa={pestana} alCambiar={cambiarPestana}>
            {pestana === 'notas' && (
              <div class="flex items-center gap-2 overflow-x-auto p-0.5 text-sm *:shrink-0 sm:flex-wrap">
                <div role="group" aria-label="Fuerza" class="flex flex-wrap gap-1">
                  {FUERZAS.filter(f => bateria || f.valor >= 0.5).map(f => (
                    <button key={f.valor} type="button" class={`${BOTON} ${fuerza === f.valor ? 'bg-ambar text-fondo' : 'bg-fondo text-white'}`} aria-pressed={fuerza === f.valor} onClick={() => {
                      setFuerza(f.valor);
                      golpear({ fuerza: f.valor });
                    }}>
                      {f.nombre}
                    </button>
                  ))}
                  {bateria && (
                    <>
                      <button
                        type="button"
                        class={`${BOTON} ${flame ? 'bg-ambar text-fondo' : 'bg-fondo text-white'}`}
                        aria-pressed={flame}
                        title="Un golpe suave justo antes"
                        onClick={() => {
                          setFlame(!flame);
                          golpear({ flame: !flame });
                        }}
                      >
                        Flame
                      </button>
                      <button
                        type="button"
                        class={`${BOTON} ${redoble ? 'bg-ambar text-fondo' : 'bg-fondo text-white'}`}
                        aria-pressed={redoble}
                        title="Rebotes de baqueta"
                        onClick={() => {
                          setRedoble(!redoble);
                          golpear({ redoble: redoble ? undefined : tipoRedoble });
                        }}
                      >
                        Redoble
                      </button>
                      {redoble && (
                        <>
                          <select
                            class={SELECTOR}
                            aria-label="Tipo de redoble"
                            value={typeof tipoRedoble === 'object' ? 'medida' : tipoRedoble === true ? 'normal' : tipoRedoble}
                            onChange={e => {
                              const elegido = e.currentTarget.value;
                              elegirRedoble(elegido === 'medida' ? medida : elegido === 'cerrado' ? elegido : true);
                            }}
                          >
                            <option value="cerrado">Cerrado</option>
                            <option value="normal">Medio</option>
                            <option value="medida">A medida</option>
                          </select>
                          {typeof tipoRedoble === 'object' && (
                            <>
                              {(['golpes', 'acento'] as const).map(campo => (
                                <label key={campo} class="flex items-center gap-2">
                                  {campo === 'golpes' ? 'Golpes' : 'Acento %'}
                                  <input
                                    key={medida[campo]}
                                    type="number"
                                    inputMode="numeric"
                                    {...MEDIDA[campo]}
                                    class="min-h-10 w-16 rounded-md border border-black bg-fondo px-2 text-right text-base tabular-nums"
                                    defaultValue={medida[campo]}
                                    onFocus={e => e.currentTarget.value === '0' && (e.currentTarget.value = '')}
                                    onBlur={e => {
                                      const { min, max } = MEDIDA[campo];
                                      const valor = Math.min(max, Math.max(min, Math.round(Number(e.currentTarget.value)) || min));
                                      e.currentTarget.value = String(valor);
                                      if (valor !== medida[campo]) elegirRedoble({ ...medida, [campo]: valor });
                                    }}
                                    onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
                                  />
                                </label>
                              ))}
                              <select
                                class={SELECTOR}
                                aria-label="Extremo acentuado"
                                value={medida.final ? 'final' : 'inicio'}
                                onChange={e => elegirRedoble({ ...medida, final: e.currentTarget.value === 'final' ? true : undefined })}
                              >
                                <option value="inicio">Acento al inicio</option>
                                <option value="final">Acento al final</option>
                              </select>
                            </>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
                <button
                  type="button"
                  class={`${BOTON} ${secuencia.humanizar ? 'bg-ambar text-fondo' : 'bg-fondo text-white'}`}
                  aria-pressed={!!secuencia.humanizar}
                  title="Toda la pista suena menos mecánica: tiempo y fuerza varían apenas"
                  onClick={() => cambiar({ secuencia: { ...secuencia, humanizar: secuencia.humanizar ? undefined : true } })}
                >
                  Humanizar
                </button>
                {!bateria && (
                  <button
                    type="button"
                    class={`${BOTON} ${secuencia.pedal ? 'bg-ambar text-fondo' : 'bg-fondo text-white'}`}
                    aria-pressed={!!secuencia.pedal}
                    title="Cada nota sigue sonando hasta el final del compás"
                    onClick={() => cambiar({ secuencia: { ...secuencia, pedal: secuencia.pedal ? undefined : true } })}
                  >
                    Pedal
                  </button>
                )}
                {!bateria && (
                  <div class="flex flex-wrap items-center gap-2">
                    <button type="button" class={flecha} aria-label="Bajar octava" disabled={grave <= 1} onClick={() => setOctava(grave - 1)}>
                      <Minus aria-hidden="true" size={18} />
                    </button>
                    <span>{octavas === 1 ? `Octava ${grave}` : `Octavas ${grave} y ${grave + 1}`}</span>
                    <button type="button" class={flecha} aria-label="Subir octava" disabled={grave >= 8 - octavas} onClick={() => setOctava(grave + 1)}>
                      <Plus aria-hidden="true" size={18} />
                    </button>
                    <button type="button" class={`${BOTON} ${octavas === 2 ? 'bg-turquesa text-fondo' : 'bg-fondo text-white'}`} aria-pressed={octavas === 2} onClick={() => setOctavas(3 - octavas)}>
                      2 octavas
                    </button>
                    <select class={SELECTOR} aria-label="Escala" value={escala} onChange={e => setEscala(e.currentTarget.value as IdEscala | '')}>
                      <option value="">Sin escala</option>
                      {Object.entries(ESCALAS).map(([id, { nombre }]) => (
                        <option key={id} value={id}>{nombre}</option>
                      ))}
                    </select>
                    <select class={SELECTOR} aria-label="Acorde" value={acorde} onChange={e => setAcorde(e.currentTarget.value as IdAcorde | '')}>
                      <option value="">Nota sola</option>
                      {Object.entries(ACORDES).map(([id, { nombre }]) => (
                        <option key={id} value={id}>{nombre}</option>
                      ))}
                    </select>
                    {escala && (
                      <select class={SELECTOR} aria-label="Nota base de la escala" value={tonica} onChange={e => setTonica(Number(e.currentTarget.value))}>
                        {Array.from({ length: 12 }, (_, i) => (
                          <option key={i} value={i}>{nombreNota(60 + i).slice(0, -1)}</option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
                <button type="button" class={`${BOTON_ICONO} bg-fondo text-white disabled:opacity-40`} aria-label="Alejar la cuadrícula" title="Alejar" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}>
                  <ZoomOut aria-hidden="true" size={18} />
                </button>
                <button type="button" class={`${BOTON_ICONO} bg-fondo text-white disabled:opacity-40`} aria-label="Acercar la cuadrícula" title="Acercar" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)}>
                  <ZoomIn aria-hidden="true" size={18} />
                </button>
                <button
                  type="button"
                  class={`${BOTON} ${seleccionando ? 'bg-turquesa text-fondo' : 'bg-fondo text-white'}`}
                  aria-pressed={seleccionando}
                  title="En computadora también con Ctrl + arrastrar"
                  onClick={() => {
                    setSeleccionando(!seleccionando);
                    setModo(null);
                    setElegido(null);
                    setPegando(undefined);
                  }}
                >
                  Seleccionar
                </button>
                {(seleccionando || seleccion.length > 0 || pegando || copiado[origen]) && (
                  <div role="group" aria-label="Notas seleccionadas" class="flex flex-wrap items-center gap-1 sm:ml-2">
                    {[
                      { nombre: 'Copiar', atajo: 'Ctrl+C', hacer: copia, falta: !seleccion.length },
                      { nombre: 'Cortar', atajo: 'Ctrl+X', hacer: cortar, falta: !seleccion.length },
                      { nombre: 'Pegar', atajo: 'Ctrl+V', hacer: empezarPegado, falta: !copiado[origen] },
                      { nombre: 'Duplicar', atajo: 'Ctrl+B', hacer: duplicar, falta: !seleccion.length },
                      { nombre: 'Borrar', atajo: 'Supr', hacer: borrar, falta: !seleccion.length },
                    ].map(a => (
                      <button key={a.nombre} type="button" class={`${BOTON} bg-tecla-clara text-fondo`} title={a.atajo} disabled={a.falta} onClick={() => a.hacer()}>
                        {a.nombre}
                      </button>
                    ))}
                    {pegando && <span class="text-white/70">Toca dónde pegar.</span>}
                  </div>
                )}
              </div>
            )}
            {pestana === 'compases' && (
              <div class="flex flex-wrap items-center gap-2 text-sm">
                <label class="flex items-center gap-2">
                  Compases
                  <input
                    key={secuencia.compases}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={COMPASES_MAXIMOS}
                    class="min-h-10 w-16 rounded-md border border-black bg-fondo px-2 text-right text-base tabular-nums"
                    defaultValue={secuencia.compases}
                    onBlur={async e => {
                      const campo = e.currentTarget;
                      const compases = fijarCompases(secuenciaVacia(), Number(campo.value)).compases;
                      campo.value = String(compases);
                      if (compases !== secuencia.compases && !(await cambiarCompases(compases))) campo.value = String(secuencia.compases);
                    }}
                    onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
                  />
                </label>
                <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} disabled={secuencia.compases >= COMPASES_MAXIMOS} onClick={() => cambiarCompases(secuencia.compases + 1)}>
                  <Plus aria-hidden="true" size={18} />
                  Compás
                </button>
                {bateria && patronesPara(secuencia).length > 0 && (
                  <select
                    class={SELECTOR}
                    aria-label="Patrón de partida"
                    value=""
                    onChange={e => {
                      const campo = e.currentTarget;
                      const patron = patronesPara(secuencia).find(p => p.id === campo.value);
                      campo.value = '';
                      if (patron) void usarPatron(patron);
                    }}
                  >
                    <option value="" disabled>Patrón…</option>
                    {patronesPara(secuencia).map(p => (
                      <option key={p.id} value={p.id}>{p.nombre}</option>
                    ))}
                  </select>
                )}
                <VentanaTramo
                  nombre="Repetir"
                  titulo="Copiar a continuación"
                  Icono={Repeat}
                  compases={secuencia.compases}
                  propuesto={compasesEscritos(secuencia)}
                  conVeces
                  aviso={(desde, hasta, veces) => {
                    // Mismo tope que al copiar: no pasar de la pista más larga.
                    const tramo = hasta - desde + 1;
                    const copias = Math.min(veces, Math.floor((COMPASES_MAXIMOS - hasta) / tramo));
                    return copias < 1 ? `No caben más: el máximo son ${COMPASES_MAXIMOS} compases.` : `La copia quedará del compás ${hasta + 1} al ${hasta + copias * tramo}.`;
                  }}
                  alAceptar={repetir}
                />
                <VentanaTramo
                  nombre="Limpiar"
                  titulo="Borrar notas"
                  Icono={Eraser}
                  compases={secuencia.compases}
                  propuesto={secuencia.compases}
                  aviso={(desde, hasta) => `Se borrarán las notas del compás ${desde} al ${hasta}${hasta === secuencia.compases ? ' (el final)' : ''}.`}
                  alAceptar={(desde, hasta) => cambiar({ secuencia: limpiarCompases(secuencia, desde, hasta) })}
                />
                <div role="group" aria-label="Qué hace la regla" class="flex flex-wrap items-center gap-1">
                  {MODOS.map(m => (
                    <button key={m.nombre} type="button" class={`${BOTON} ${!seleccionando && modo === m.valor ? 'bg-turquesa text-fondo' : 'bg-fondo text-white'}`} aria-pressed={!seleccionando && modo === m.valor} onClick={() => {
                      setModo(m.valor);
                      setSeleccionando(false);
                    }}>
                      {m.nombre}
                    </button>
                  ))}
                  {modo && <span class="text-white/70">Toca los números de arriba de la cuadrícula.</span>}
                </div>
              </div>
            )}
            {pestana === 'sonido' && (
              <div class="flex flex-wrap items-center gap-2 text-sm">
                <select
                  class={SELECTOR}
                  aria-label={bateria ? 'Kit' : 'Instrumento'}
                  value={bateria ? borrador.kit : borrador.instrumento}
                  onChange={e => {
                    if (bateria) return cambiar({ kit: leerKit(e.currentTarget.value) });
                    const instrumento = leerInstrumento(e.currentTarget.value);
                    // Sin notas todavía, la cuadrícula va a la octava del instrumento.
                    if (!secuencia.casillas.length) setOctava(octavaDe(instrumento));
                    cambiar({ instrumento });
                  }}
                >
                  {(bateria ? KITS : INSTRUMENTOS).map(o => (
                    <option key={o.id} value={o.id}>{o.nombre}</option>
                  ))}
                </select>
                <PanelEfectos efectos={borrador.efectos} alCambiar={(efectos: EstadoEfectos) => cambiar({ efectos })} />
              </div>
            )}
          </Pestanas>
        </div>

        <Cuadricula
          seleccion={seleccion}
          seleccionando={seleccionando}
          pegando={pegando}
          alSeleccionar={seleccionar}
          alMover={mover}
          alSoltarPegado={(paso, fila) => {
            colocar(secuencia, pegando!, paso, fila);
            setPegando(undefined);
          }}
          modo={modo}
          alDividir={aplicarDivision}
          secuencia={secuencia}
          teclas={!bateria}
          posicion={posicion}
          marca={Math.min(marca, casillas - 1) / casillas}
          vista={vista}
          fraccion={lugar / 100}
          alBuscar={buscar}
          filas={filasDe(bateria, grave, octavas, tonica, escala)}
          fuerza={fuerza}
          flame={flame}
          redoble={redoble ? tipoRedoble : undefined}
          zoom={ZOOMS[zoom]!}
          acorde={bateria ? '' : acorde}
          alCambiar={(nueva, sigue) => cambiar({ secuencia: nueva }, sigue)}
          alPoner={fila => {
            // Con el bucle sonando no hace falta la muestra suelta.
            if (escuchando) return;
            if (fila.pieza) tocar(PIEZAS.find(p => p.id === fila.pieza)!, fuerza);
            else void sonarNota(borrador.instrumento ?? INSTRUMENTO_INICIAL, fila.midi!, fuerza);
          }}
        />
      </div>
    </dialog>
  );
};
