import { PISTAS_MAXIMAS, unirGeneradas, type Pista, type Proyecto } from '../lib/proyecto';

const PROYECTOS = 'proyectos';
const AUDIOS = 'audios';

let conexion: Promise<IDBDatabase> | undefined;

const abrir = () =>
  (conexion ??= new Promise<IDBDatabase>((listo, fallo) => {
    const pedido = indexedDB.open('ruthebeat', 1);
    pedido.onupgradeneeded = () => {
      pedido.result.createObjectStore(PROYECTOS, { keyPath: 'id' });
      pedido.result.createObjectStore(AUDIOS);
    };
    pedido.onsuccess = () => listo(pedido.result);
    pedido.onerror = () => {
      conexion = undefined;
      fallo(pedido.error);
    };
  }));

// Todo lo que haga "hacer" se guarda junto o no se guarda.
const transaccion = async <T>(modo: IDBTransactionMode, hacer: (proyectos: IDBObjectStore, audios: IDBObjectStore) => () => T) => {
  const base = await abrir();
  return new Promise<T>((listo, fallo) => {
    const t = base.transaction([PROYECTOS, AUDIOS], modo);
    const resultado = hacer(t.objectStore(PROYECTOS), t.objectStore(AUDIOS));
    t.oncomplete = () => listo(resultado());
    t.onabort = t.onerror = () => fallo(t.error ?? new Error('No se pudo guardar.'));
  });
};

export const listar = () =>
  transaccion('readonly', proyectos => {
    const pedido = proyectos.getAll();
    return () => (pedido.result as Proyecto[]).sort((a, b) => b.modificado - a.modificado);
  });

export const obtener = (id: string) =>
  transaccion('readonly', proyectos => {
    const pedido = proyectos.get(id);
    return () => pedido.result as Proyecto | undefined;
  });

export const guardar = (proyecto: Proyecto) =>
  transaccion('readwrite', proyectos => {
    proyectos.put(proyecto);
    return () => {};
  });

// Lee y escribe el proyecto dentro de la misma transacción, para no pisar cambios de otra pestaña.
const cambiar = (id: string, hacer: (proyecto: Proyecto, audios: IDBObjectStore) => Proyecto | null) =>
  transaccion('readwrite', (proyectos, audios) => {
    let guardado = false;
    const pedido = proyectos.get(id);
    pedido.onsuccess = () => {
      const nuevo = pedido.result && hacer(pedido.result as Proyecto, audios);
      if (!nuevo) return;
      proyectos.put({ ...nuevo, modificado: Date.now() });
      guardado = true;
    };
    return () => guardado;
  });

// false: el proyecto ya no existe o está lleno.
export const guardarPista = (idProyecto: string, pista: Pista, audio: Blob) =>
  cambiar(idProyecto, (proyecto, audios) => {
    if (proyecto.pistas.length >= PISTAS_MAXIMAS) return null;
    audios.put(audio, pista.id);
    return { ...proyecto, pistas: [...proyecto.pistas, pista] };
  });

export const reemplazarPista = (idProyecto: string, pista: Pista, audio: Blob) =>
  cambiar(idProyecto, (proyecto, audios) => {
    if (!proyecto.pistas.some(p => p.id === pista.id)) return null;
    audios.put(audio, pista.id);
    return { ...proyecto, pistas: proyecto.pistas.map(p => (p.id === pista.id ? pista : p)) };
  });

export const quitarPista = (idProyecto: string, idPista: string) =>
  cambiar(idProyecto, (proyecto, audios) => {
    audios.delete(idPista);
    return { ...proyecto, pistas: proyecto.pistas.filter(p => p.id !== idPista) };
  });

export const borrar = (id: string) =>
  transaccion('readwrite', (proyectos, audios) => {
    const pedido = proyectos.get(id);
    pedido.onsuccess = () => {
      (pedido.result as Proyecto | undefined)?.pistas.forEach(p => audios.delete(p.id));
      proyectos.delete(id);
    };
    return () => {};
  });

export const leerAudio = (idPista: string) =>
  transaccion('readonly', (_, audios) => {
    const pedido = audios.get(idPista);
    return () => pedido.result as Blob | undefined;
  });

// Guarda un proyecto abierto de un archivo, con sus audios; si reemplaza a otro, borra los audios viejos.
export const importar = (proyecto: Proyecto, generadas: { id: string; audio: Blob }[]) =>
  transaccion('readwrite', (proyectos, audios) => {
    const pedido = proyectos.get(proyecto.id);
    pedido.onsuccess = () => {
      (pedido.result as Proyecto | undefined)?.pistas.forEach(p => audios.delete(p.id));
      generadas.forEach(g => audios.put(g.audio, g.id));
      proyectos.put(proyecto);
    };
    return () => {};
  });

// Solo escribe lo que cambió: el resto pudo modificarse en otra pestaña. false: el proyecto ya no existe.
export const cambiarDatos = (id: string, cambio: Partial<Pick<Proyecto, 'nombre' | 'bpm' | 'swing' | 'volumen'>>) =>
  cambiar(id, proyecto => ({ ...proyecto, ...cambio }));

export const cambiarDatosDePista = (id: string, idPista: string, cambio: Partial<Pista>) =>
  cambiar(id, proyecto =>
    proyecto.pistas.some(p => p.id === idPista) ? { ...proyecto, pistas: proyecto.pistas.map(p => (p.id === idPista ? { ...p, ...cambio } : p)) } : null,
  );

// BPM, pistas y sus audios: se guarda todo o nada.
export const guardarConAudio = (idProyecto: string, cambio: Partial<Pick<Proyecto, 'bpm' | 'swing'>>, generadas: { pista: Pista; audio: Blob; nueva?: boolean }[]) =>
  cambiar(idProyecto, (proyecto, audios) => {
    const { lista, escritas } = unirGeneradas(proyecto.pistas, generadas);
    if (lista.length > PISTAS_MAXIMAS) return null;
    generadas.filter(g => escritas.includes(g.pista.id)).forEach(g => audios.put(g.audio, g.pista.id));
    return { ...proyecto, ...cambio, pistas: lista };
  });
