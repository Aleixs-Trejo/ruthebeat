import { BLANCAS, TECLAS_PIANO, VISIBLES_MIN } from '../lib/piano';
import { moverTeclado } from '../stores/teclado';

interface Props {
  indice: number;
  inicio: number;
  visibles: number;
  maximo: number;
}

const BOTON = 'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-black bg-ambar text-fondo disabled:cursor-default disabled:opacity-40';

const Icono = ({ d }: { d: string }) => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <path d={d} />
  </svg>
);

export const MapaPiano = ({ indice, inicio, visibles, maximo }: Props) => {
  const mover = (nuevo: number) => moverTeclado(indice, { inicio: nuevo });
  // El zoom mantiene el centro de la vista.
  const zoom = (cambio: number) => moverTeclado(indice, { visibles: visibles + cambio, inicio: inicio - cambio / 2 });
  const arrastrar = (e: PointerEvent) => {
    const caja = (e.currentTarget as Element).getBoundingClientRect();
    mover(Math.round(((e.clientX - caja.left) / caja.width) * BLANCAS - visibles / 2));
  };
  const nombre = indice === 0 ? 'teclado superior' : 'teclado inferior';
  const fin = BLANCAS - visibles;

  const boton = (etiqueta: string, d: string, onClick: () => void, deshabilitado: boolean) => (
    <button type="button" class={BOTON} aria-label={`${etiqueta}, ${nombre}`} disabled={deshabilitado} onClick={onClick}>
      <Icono d={d} />
    </button>
  );

  return (
    <div class="flex items-center gap-1 py-1">
      {boton('Octava anterior', 'M11 6l-6 6 6 6M19 6l-6 6 6 6', () => mover(inicio - 7), inicio <= 0)}
      {boton('Nota anterior', 'M15 6l-6 6 6 6', () => mover(Math.ceil(inicio) - 1), inicio <= 0)}
      <svg
        viewBox={`0 0 ${BLANCAS} 10`}
        preserveAspectRatio="none"
        class="h-8 min-w-0 flex-1 cursor-grab touch-none rounded-sm border border-black"
        aria-hidden="true"
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          arrastrar(e);
        }}
        onPointerMove={e => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) arrastrar(e);
        }}
      >
        <rect width={BLANCAS} height="10" class="fill-tecla-clara" />
        {TECLAS_PIANO.map(t =>
          t.negra ? (
            <rect key={t.midi} x={t.blancasAntes - 0.3} width="0.6" height="6" class="fill-tecla-oscura" />
          ) : (
            <rect key={t.midi} x={t.blancasAntes} width="0.08" height="10" class="fill-tecla-oscura" />
          ),
        )}
        <rect width={inicio} height="10" class="fill-fondo opacity-60" />
        <rect x={inicio + visibles} width={fin - inicio} height="10" class="fill-fondo opacity-60" />
      </svg>
      {boton('Nota siguiente', 'M9 6l6 6-6 6', () => mover(Math.floor(inicio) + 1), inicio >= fin)}
      {boton('Octava siguiente', 'M5 6l6 6-6 6M13 6l6 6-6 6', () => mover(inicio + 7), inicio >= fin)}
      {boton('Alejar', 'M5 12h14', () => zoom(2), visibles >= maximo)}
      {boton('Acercar', 'M12 5v14M5 12h14', () => zoom(-2), visibles <= VISIBLES_MIN)}
    </div>
  );
};
