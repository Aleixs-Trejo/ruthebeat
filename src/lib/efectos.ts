export const CLAVE_EFECTOS = 'ruthebeat:efectos:v2';

// Las perillas van de 0 a 100; `min` y `max` son los valores reales que recibe el audio.
const control = (etiqueta: string, inicial: number, min: number, max: number, unidad: string) => ({ etiqueta, inicial, min, max, unidad });
const mezcla = (inicial: number) => control('Mezcla', inicial, 0, 100, '%');

export const EFECTOS = [
  { id: 'distorsion', nombre: 'Distorsión', controles: [control('Intensidad', 75, 0, 100, '%'), control('Tono', 75, 500, 8000, 'Hz'), mezcla(80)] },
  { id: 'chorus', nombre: 'Chorus', controles: [control('Velocidad', 35, 0.2, 6, 'Hz'), control('Profundidad', 90, 0, 100, '%'), mezcla(55)] },
  { id: 'eco', nombre: 'Eco', controles: [control('Tiempo', 30, 50, 1000, 'ms'), control('Repetición', 60, 0, 80, '%'), mezcla(70)] },
  { id: 'reverb', nombre: 'Reverb', controles: [control('Duración', 45, 0.5, 8, 's'), control('Antesala', 20, 0, 100, 'ms'), mezcla(70)] },
] as const;

export type IdEfecto = (typeof EFECTOS)[number]['id'];
export type EstadoEfectos = Record<IdEfecto, { activo: boolean; valores: number[] }>;

export const escalar = (valor: number, min: number, max: number) => min + (valor / 100) * (max - min);

export const textoControl = (valor: number, { min, max, unidad }: { min: number; max: number; unidad: string }) => {
  const real = escalar(valor, min, max);
  return `${Number(real.toFixed(max <= 10 ? 1 : 0))} ${unidad}`;
};

const limitar = (valor: number) => Math.min(100, Math.max(0, Math.round(valor)));

export const efectosIniciales = () =>
  Object.fromEntries(EFECTOS.map(e => [e.id, { activo: false, valores: e.controles.map(c => c.inicial) }])) as EstadoEfectos;

export const leerEfectos = (guardado: string | null): EstadoEfectos => {
  let datos: any;
  try {
    datos = JSON.parse(guardado ?? '');
  } catch {}

  const efectos = efectosIniciales();
  for (const { id } of EFECTOS) {
    const { activo, valores } = datos?.[id] ?? {};
    if (typeof activo === 'boolean') efectos[id].activo = activo;
    efectos[id].valores = efectos[id].valores.map((inicial, i) => (Number.isFinite(valores?.[i]) ? limitar(valores[i]) : inicial));
  }
  return efectos;
};

const cambiarEfecto = (estado: EstadoEfectos, id: IdEfecto, cambio: Partial<EstadoEfectos[IdEfecto]>): EstadoEfectos => ({ ...estado, [id]: { ...estado[id], ...cambio } });

export const alternar = (estado: EstadoEfectos, id: IdEfecto) => cambiarEfecto(estado, id, { activo: !estado[id].activo });

// Mover una perilla enciende el efecto: apagado no se oiría nada.
export const moverPerilla = (estado: EstadoEfectos, id: IdEfecto, indice: number, valor: number) =>
  cambiarEfecto(estado, id, { activo: true, valores: estado[id].valores.map((v, i) => (i === indice ? limitar(valor) : v)) });

// Vuelve las perillas a su valor inicial sin apagar el efecto.
export const restablecer = (estado: EstadoEfectos, id: IdEfecto) => cambiarEfecto(estado, id, { valores: EFECTOS.find(e => e.id === id)!.controles.map(c => c.inicial) });
