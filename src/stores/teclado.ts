import { atom } from 'nanostores';
import { aplicarEfectos, atacar, fijarInstrumento, fijarVolumen, soltar } from '../audio/motor';
import { CLAVE_EFECTOS, EFECTOS, efectosIniciales, leerEfectos, type EstadoEfectos, type IdEfecto } from '../lib/efectos';
import { AJUSTES_INICIALES, CLAVE_AJUSTES, leerAjustes, type Ajustes } from '../lib/ajustes';
import { CLAVE_INSTRUMENTO, INSTRUMENTO_INICIAL, leerInstrumento, type IdInstrumento } from '../lib/instrumentos';
import { indiceDeDo, limitarInicio, limitarVisibles, nombreNota } from '../lib/piano';
import { limitarOctava, OCTAVA_INICIAL } from '../lib/teclado';
import { crearVoces } from '../lib/voces';
import { anotarAtaque, anotarSuelta } from './registro';
import { CLAVE_VOLUMEN, leerVolumen, limitarVolumen, VOLUMEN_INICIAL } from '../lib/volumen';

export const $octava = atom(OCTAVA_INICIAL);
export const $volumen = atom(VOLUMEN_INICIAL);
export const $ajustes = atom<Ajustes>(AJUSTES_INICIALES);
export const $pulsadas = atom<number[]>([]);
export const $sustain = atom(false);
export const $instrumento = atom<IdInstrumento>(INSTRUMENTO_INICIAL);
export const $cargando = atom(false);
export const $fallo = atom(false);
export const $efectos = atom<EstadoEfectos>(efectosIniciales());

// El almacenamiento puede estar bloqueado (modo privado, permisos).
const leer = (clave: string) => {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
};

const guardar = (clave: string, valor: string) => {
  try {
    localStorage.setItem(clave, valor);
  } catch {}
};

const voces = crearVoces({
  atacar: midi => {
    atacar(nombreNota(midi));
    anotarAtaque(midi);
  },
  soltar: midi => {
    soltar(nombreNota(midi));
    anotarSuelta(midi);
  },
});
const publicar = () => $pulsadas.set(voces.pulsadas());

export const pulsar = (fuente: string, midi: number) => {
  voces.pulsar(fuente, midi);
  publicar();
};

export const levantar = (fuente: string) => {
  voces.levantar(fuente);
  publicar();
};

export const soltarTodo = () => {
  voces.soltarTodo();
  publicar();
};

// El pedal puede venir del botón (fijo) o de la barra espaciadora (mientras se mantiene).
let pedalFijo = false;
let pedalMomentaneo = false;
const aplicarPedal = () => {
  const activo = pedalFijo || pedalMomentaneo;
  $sustain.set(activo);
  voces.sustain(activo);
};

export const alternarSustain = () => {
  pedalFijo = !$sustain.get();
  pedalMomentaneo = false;
  aplicarPedal();
};

export const pisarSustain = (pisado: boolean) => {
  pedalMomentaneo = pisado;
  aplicarPedal();
};

const guardarAjustes = (ajustes: Ajustes) => {
  $ajustes.set(ajustes);
  guardar(CLAVE_AJUSTES, JSON.stringify(ajustes));
};

export const moverTeclado = (indice: number, cambio: { inicio?: number; visibles?: number }) => {
  const actual = $ajustes.get();
  const teclados = actual.teclados.map((teclado, i) => {
    if (i !== indice) return teclado;
    const visibles = limitarVisibles(cambio.visibles ?? teclado.visibles);
    return { visibles, inicio: limitarInicio(cambio.inicio ?? teclado.inicio, visibles) };
  });
  guardarAjustes({ ...actual, teclados });
};

export const alternarDobles = () => {
  // El teclado que se oculta no recibe el fin de sus toques.
  soltarTodo();
  guardarAjustes({ ...$ajustes.get(), dobles: !$ajustes.get().dobles });
};

// La octava de la computadora también lleva el teclado de abajo hasta ella.
export const cambiarOctava = (octava: number) => {
  $octava.set(limitarOctava(octava));
  moverTeclado(1, { inicio: indiceDeDo($octava.get()) });
};

const aplicarVolumen = (valor: number) => {
  $volumen.set(valor);
  fijarVolumen(valor);
};

// El que de verdad está sonando: a él se vuelve si una descarga falla.
let sonando = INSTRUMENTO_INICIAL;
let elegido = INSTRUMENTO_INICIAL;

export const cambiarInstrumento = async (valor: string) => {
  const id = leerInstrumento(valor);
  elegido = id;
  $instrumento.set(id);
  $fallo.set(false);
  $cargando.set(true);
  try {
    if (!(await fijarInstrumento(id))) return;
    // Lo que sonaba con el anterior no recibiría su final.
    soltarTodo();
    sonando = id;
    guardar(CLAVE_INSTRUMENTO, id);
  } catch {
    // Falló una descarga que ya no interesa.
    if (id !== elegido) return;
    $instrumento.set(sonando);
    $fallo.set(true);
  }
  $cargando.set(false);
};

const publicarEfectos = (efectos: EstadoEfectos) => {
  $efectos.set(efectos);
  aplicarEfectos(efectos);
};

const guardarEfecto = (id: IdEfecto, cambio: Partial<EstadoEfectos[IdEfecto]>) => {
  const efectos = { ...$efectos.get(), [id]: { ...$efectos.get()[id], ...cambio } };
  publicarEfectos(efectos);
  guardar(claveEfectos, JSON.stringify(efectos));
};

// La batería guarda sus efectos aparte de los del teclado.
let claveEfectos = CLAVE_EFECTOS;

export const cargarSonido = (clave = CLAVE_EFECTOS) => {
  claveEfectos = clave;
  publicarEfectos(leerEfectos(leer(clave)));
  aplicarVolumen(leerVolumen(leer(CLAVE_VOLUMEN)));
};

export const alternarEfecto = (id: IdEfecto) => guardarEfecto(id, { activo: !$efectos.get()[id].activo });

export const ajustarEfecto = (id: IdEfecto, indice: number, valor: number) =>
  // Mover una perilla enciende el efecto: apagado no se oiría nada.
  guardarEfecto(id, { activo: true, valores: $efectos.get()[id].valores.map((v, i) => (i === indice ? limitarVolumen(valor) : v)) });

// Vuelve las perillas a su valor inicial sin apagar el efecto.
export const restablecerEfecto = (id: IdEfecto) =>
  guardarEfecto(id, { valores: EFECTOS.find(e => e.id === id)!.controles.map(c => c.inicial) });

export const cargarAjustes = () => {
  cargarSonido();
  void cambiarInstrumento(leer(CLAVE_INSTRUMENTO) ?? INSTRUMENTO_INICIAL);
  $ajustes.set(leerAjustes(leer(CLAVE_AJUSTES)));
};

export const cambiarVolumen = (valor: number) => {
  const limitado = limitarVolumen(valor);
  aplicarVolumen(limitado);
  guardar(CLAVE_VOLUMEN, String(limitado));
};
