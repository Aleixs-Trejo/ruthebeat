import { KITS, leerKit } from '../../lib/bateria';
import type { EstadoEfectos } from '../../lib/efectos';
import { INSTRUMENTOS, leerInstrumento, octavaDe } from '../../lib/instrumentos';
import type { Pista } from '../../lib/proyecto';
import type { Secuencia } from '../../lib/secuencia';
import { PanelEfectos } from '../PanelEfectos';
import { SELECTOR } from './estilos';

interface Props {
  bateria: boolean;
  borrador: Pista & { efectos: EstadoEfectos };
  secuencia: Secuencia;
  cambiar: (cambio: Partial<Pista & { efectos: EstadoEfectos }>) => void;
  setOctava: (octava: number) => void;
}

export const PestanaSonido = ({ bateria, borrador, secuencia, cambiar, setOctava }: Props) => {
  return (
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
  );
};
