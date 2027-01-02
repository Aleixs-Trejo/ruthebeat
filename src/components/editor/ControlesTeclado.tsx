import { Minus, Plus } from 'lucide-preact';
import { ACORDES, type IdAcorde } from '../../lib/acordes';
import { ESCALAS, type IdEscala } from '../../lib/escalas';
import { nombreNota } from '../../lib/piano';
import { BOTON, BOTON_ICONO } from '../estilos';
import { SELECTOR } from './estilos';

export interface Teclado {
  grave: number;
  octavas: number;
  setOctava: (octava: number) => void;
  setOctavas: (octavas: number) => void;
  escala: IdEscala | '';
  setEscala: (escala: IdEscala | '') => void;
  tonica: number;
  setTonica: (tonica: number) => void;
  acorde: IdAcorde | '';
  setAcorde: (acorde: IdAcorde | '') => void;
}

interface Props {
  teclado: Teclado;
}

export const ControlesTeclado = ({ teclado }: Props) => {
  const { grave, octavas, setOctava, setOctavas, escala, setEscala, tonica, setTonica, acorde, setAcorde } = teclado;
  const flecha = `${BOTON_ICONO} bg-tecla-clara text-fondo`;

  return (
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
  );
};
