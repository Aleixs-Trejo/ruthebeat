import { indiceDeDo, limitarInicio, limitarVisibles } from './piano';

export const CLAVE_AJUSTES = 'ruthebeat:teclado';

// El primero es el teclado de arriba (agudos); el segundo, el de abajo.
export const AJUSTES_INICIALES = {
  dobles: true,
  teclados: [
    { inicio: indiceDeDo(5), visibles: 14 },
    { inicio: indiceDeDo(3), visibles: 14 },
  ],
};

export type Ajustes = typeof AJUSTES_INICIALES;

export const leerAjustes = (guardado: string | null): Ajustes => {
  let datos: any;
  try {
    datos = JSON.parse(guardado ?? '');
  } catch {}

  const teclados = AJUSTES_INICIALES.teclados.map((inicial, i) => {
    const { inicio, visibles } = datos?.teclados?.[i] ?? {};
    const zoom = Number.isFinite(visibles) ? limitarVisibles(visibles) : inicial.visibles;
    return { inicio: limitarInicio(Number.isFinite(inicio) ? inicio : inicial.inicio, zoom), visibles: zoom };
  });

  return { dobles: typeof datos?.dobles === 'boolean' ? datos.dobles : AJUSTES_INICIALES.dobles, teclados };
};
