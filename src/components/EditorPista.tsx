import { Music, Ruler, SlidersHorizontal } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { cargarMuestras, fijarKit, tocar } from '../audio/bateria';
import { iniciarClics } from '../audio/pista';
import { prepararBucle, sonarDesde, sonarNota } from '../audio/bucle';
import { clicsDe, clicsEnBucle } from '../lib/cancion';
import { KITS, PIEZAS } from '../lib/bateria';
import { leerEfectos } from '../lib/efectos';
import { escribirBorrador, leerBorrador } from '../lib/borrador';
import { crearHistorial, deshacer, iguales, registrar, rehacer } from '../lib/historial';
import { INSTRUMENTO_INICIAL, octavaDe } from '../lib/instrumentos';
import { ponerPatron, type Patron } from '../lib/patrones';
import { type IdAcorde } from '../lib/acordes';
import { lugarEnEscala, type IdEscala } from '../lib/escalas';
import { nombreNota } from '../lib/piano';
import type { Pista } from '../lib/proyecto';
import { casillasFuera, partesDe, tiemposDe, COMPASES_MAXIMOS, copiarCompases, dividir, fijarCompases, secuenciaVacia, type Casilla, type Division, type Secuencia, type Medida } from '../lib/secuencia';
import type { Vista } from '../lib/vista';
import { confirmar } from '../stores/confirmacion';
import { $proyecto, detener, guardarSecuencia } from '../stores/estudio';
import { avisar } from '../stores/toast';
import { Cuadricula, type Fila } from './Cuadricula';
import { VENTANA } from './estilos';
import { abarcar, conGolpe, copiar, estirar, enRecuadro, filaDe, pegar, quitar, todo, type Portapapeles, type Recuadro } from '../lib/seleccion';
import { ID_ATAJOS } from './Atajos';
import { Ayuda } from './Ayuda';
import { BarraEditor } from './editor/BarraEditor';
import { PestanaCompases } from './editor/PestanaCompases';
import { PestanaNotas } from './editor/PestanaNotas';
import { PestanaSonido } from './editor/PestanaSonido';
import { ZOOMS } from './editor/estilos';
import { Pestanas } from './Pestanas';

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

const PESTANAS = [
  { id: 'notas' as const, nombre: 'Notas', Icono: Music },
  { id: 'compases' as const, nombre: 'Compases', Icono: Ruler },
  { id: 'sonido' as const, nombre: 'Sonido', Icono: SlidersHorizontal },
];

// La pista llega sin guardar si es nueva: solo existe al pulsar Guardar.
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

  const alargarSeleccion = (sentido: 1 | -1) => {
    if (!seleccion.length) return;
    const hecho = estirar(secuencia, seleccion, sentido);
    cambiar({ secuencia: hecho.secuencia });
    setElegido({ recuadro: abarcar(elegido!.recuadro, hecho.notas), notas: hecho.notas });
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
    } else if (e.type === 'keydown' && e.shiftKey && !bateria && seleccion.length && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      alargarSeleccion(e.key === 'ArrowRight' ? 1 : -1);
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
        <div class={`flex shrink-0 gap-1 ${plegado}`}>
          <input
            type="text"
            aria-label="Nombre de la pista"
            maxLength={40}
            autoComplete="off"
            class="min-h-10 min-w-0 flex-1 rounded-md border border-black bg-fondo px-2 text-base font-bold"
            value={borrador.nombre}
            onInput={e => renombrar(e.currentTarget.value)}
          />
          <Ayuda de="editor" alEntrar />
        </div>

        <BarraEditor
          escuchando={escuchando}
          generando={generando}
          alEscuchar={alternarEscucha}
          metronomo={metronomo}
          setMetronomo={setMetronomo}
          vista={vista}
          setVista={setVista}
          lugar={lugar}
          setLugar={setLugar}
          hayDeshacer={!!historial.pasado.length}
          hayRehacer={!!historial.futuro.length}
          alDeshacer={() => recorrer(deshacer)}
          alRehacer={() => recorrer(rehacer)}
          herramientas={herramientas}
          setHerramientas={setHerramientas}
          guardando={guardando}
          alCancelar={cancelar}
          alGuardar={guardar}
        />

        <div class={plegado}>
          <Pestanas etiqueta="Herramientas" pestanas={PESTANAS} activa={pestana} alCambiar={cambiarPestana}>
            {pestana === 'notas' && (
              <PestanaNotas
                bateria={bateria}
                secuencia={secuencia}
                cambiar={cambiar}
                golpe={{ fuerza, setFuerza, flame, setFlame, redoble, setRedoble, tipoRedoble, medida, elegirRedoble, golpear }}
                teclado={{ grave, octavas, setOctava, setOctavas, escala, setEscala, tonica, setTonica, acorde, setAcorde }}
                zoom={zoom}
                setZoom={setZoom}
                seleccion={{
                  seleccionando,
                  alSeleccionar: () => {
                    setSeleccionando(!seleccionando);
                    setModo(null);
                    setElegido(null);
                    setPegando(undefined);
                  },
                  hay: seleccion.length > 0,
                  hayCopia: !!copiado[origen],
                  pegando: !!pegando,
                  copia,
                  cortar,
                  empezarPegado,
                  duplicar,
                  borrar,
                  ...(!bateria && { estirar: alargarSeleccion }),
                }}
              />
            )}
            {pestana === 'compases' && (
              <PestanaCompases
                bateria={bateria}
                secuencia={secuencia}
                cambiar={cambiar}
                cambiarCompases={cambiarCompases}
                repetir={repetir}
                usarPatron={usarPatron}
                seleccionando={seleccionando}
                setSeleccionando={setSeleccionando}
                modo={modo}
                setModo={setModo}
              />
            )}
            {pestana === 'sonido' && <PestanaSonido bateria={bateria} borrador={borrador} secuencia={secuencia} cambiar={cambiar} setOctava={setOctava} />}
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
