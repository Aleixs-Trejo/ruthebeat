import { useRef } from 'preact/hooks';
import { ponerTramo, type Tramo } from '../../lib/pedal';
import { barras, celdasDe, conPedal, partesDe, type Secuencia } from '../../lib/secuencia';

interface Props {
  secuencia: Secuencia;
  alCambiar: (secuencia: Secuencia, sigue?: boolean) => void;
}

interface Gesto {
  // Casilla donde empezó y los demás tramos, como estaban.
  inicio: number;
  resto: Tramo[];
  // El tramo tocado; sin él se está marcando uno nuevo.
  tocado?: Tramo;
  modo: 'nuevo' | 'mover' | 'desde' | 'hasta';
  movido: boolean;
}

export const FranjaPedal = ({ secuencia, alCambiar }: Props) => {
  const gesto = useRef<Gesto | null>(null);
  const celdas = celdasDe(secuencia);
  const total = partesDe(secuencia);
  const tramos = secuencia.pedal ?? [];
  const compasDe = (paso: number) => barras(secuencia).findLastIndex(b => b.inicio <= paso) + 1;
  const celdaEn = (e: PointerEvent) => {
    const { left, width } = (e.currentTarget as Element).getBoundingClientRect();
    const paso = Math.min(0.999999, Math.max(0, (e.clientX - left) / width)) * total;
    return celdas.findLastIndex(c => c.paso <= paso);
  };
  const bordes = (i: number): Tramo => [celdas[i]!.paso, celdas[i]!.paso + celdas[i]!.largo];
  const dejar = (nuevos: Tramo[], sigue?: boolean) => alCambiar(conPedal(secuencia, nuevos), sigue);

  const empezar = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const inicio = celdaEn(e);
    const [desde, hasta] = bordes(inicio);
    const tocado = tramos.find(([a, b]) => a < hasta && b > desde);
    // En los extremos se estira; en el medio se mueve.
    const modo = !tocado ? 'nuevo' : tocado[1] - tocado[0] > hasta - desde && tocado[0] >= desde ? 'desde' : tocado[1] <= hasta && tocado[0] < desde ? 'hasta' : 'mover';
    gesto.current = { inicio, tocado, modo, resto: tramos.filter(t => t !== tocado), movido: false };
    if (!tocado) dejar(ponerTramo(tramos, desde, hasta));
  };
  const seguir = (e: PointerEvent) => {
    const g = gesto.current;
    if (!g) return;
    const i = celdaEn(e);
    if (!g.movido && i === g.inicio) return;
    const sigue = g.movido || g.modo === 'nuevo';
    g.movido = true;
    const [desde, hasta] = bordes(i);
    let [a, b] = g.tocado ?? bordes(g.inicio);
    if (g.modo === 'nuevo') [a, b] = [Math.min(a, desde), Math.max(b, hasta)];
    else if (g.modo === 'desde') a = Math.min(desde, b - celdas[i]!.largo);
    else if (g.modo === 'hasta') b = Math.max(hasta, a + celdas[i]!.largo);
    else {
      const salto = Math.min(total - b, Math.max(-a, desde - celdas[g.inicio]!.paso));
      [a, b] = [a + salto, b + salto];
    }
    dejar(ponerTramo(g.resto, a, b), sigue);
  };
  const terminar = () => {
    const g = gesto.current;
    gesto.current = null;
    // Un toque sobre un tramo, sin arrastrar, lo quita.
    if (g?.tocado && !g.movido) dejar(g.resto);
  };

  return (
    <div class="flex items-center gap-0.5">
      <span class="sticky left-0 z-20 flex h-6 w-20 shrink-0 items-center bg-panel text-xs font-bold">Pedal</span>
      <div
        role="group"
        aria-label="Pedal: arrastra para marcar dónde está pisado"
        class="relative h-6 flex-1 cursor-pointer touch-none rounded border border-black bg-fondo"
        onPointerDown={empezar}
        onPointerMove={seguir}
        onPointerUp={terminar}
        onPointerCancel={() => (gesto.current = null)}
      >
        {tramos.map(([a, b]) => (
          <button
            key={a}
            type="button"
            class="absolute inset-y-0.5 cursor-grab rounded-sm bg-turquesa focus-visible:outline-2 focus-visible:outline-white"
            style={{ left: `${(a / total) * 100}%`, width: `${((b - a) / total) * 100}%` }}
            aria-label={`Pedal del compás ${compasDe(a)} al ${compasDe(b - 1)}. Suprimir lo quita`}
            onKeyDown={e => {
              if (e.key !== 'Delete' && e.key !== 'Backspace') return;
              e.preventDefault();
              e.stopPropagation();
              dejar(tramos.filter(t => t[0] !== a));
            }}
          />
        ))}
      </div>
    </div>
  );
};
