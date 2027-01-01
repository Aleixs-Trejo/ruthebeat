import type { Pista } from './proyecto';

// Lo que cambia el editor. volumen, paneo y demás se guardan aparte, al instante.
const editable = ({ nombre, instrumento, kit, efectos, secuencia }: Pista) => ({ nombre, instrumento, kit, efectos, secuencia });

// De qué versión guardada partió: si la pista cambió desde entonces, el borrador ya no vale.
const base = ({ instrumento, kit, efectos, secuencia }: Pista) => JSON.stringify([instrumento, kit, efectos, secuencia]);

export const escribirBorrador = (inicial: Pista, actual: Pista) => JSON.stringify({ base: base(inicial), cambio: editable(actual) });

// null si no hay nada que recuperar o está dañado.
export const leerBorrador = <T extends Pista>(guardado: string | null, inicial: T): T | null => {
  try {
    const dato = JSON.parse(guardado ?? 'null');
    if (dato?.base !== base(inicial) || dato.cambio?.secuencia?.partes !== 12 || !Array.isArray(dato.cambio.secuencia.casillas)) return null;
    return { ...inicial, ...dato.cambio };
  } catch {
    return null;
  }
};
