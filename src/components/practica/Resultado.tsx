import type { Marcador } from '../../lib/marcador';
import { puntaje, type Objetivo } from '../../lib/practica';
import { BOTON } from '../estilos';
import { enlaceSocialex } from '../../lib/socialex';

interface Props {
  objetivos: Objetivo[];
  deMas: number;
  marcador: Marcador;
  record: number | null;
  fallos: { compas: number; fallos: number }[];
  alRepetir: () => void;
  alAjustar: () => void;
}

export const Resultado = ({ objetivos, deMas, marcador, record, fallos, alRepetir, alAjustar }: Props) => {
  const cuenta = (e: Objetivo['estado']) => objetivos.filter(o => o.estado === e).length;
  return (
    <div class="flex flex-col items-center gap-2 text-center" role="status">
      <p class="text-7xl font-bold text-turquesa tabular-nums">{puntaje(objetivos, deMas)} %</p>
      <p class="font-bold text-ambar tabular-nums">
        {marcador.puntos} puntos · mejor combo {marcador.mejor}
      </p>
      <p class="text-sm text-white/70">
        A tiempo: {cuenta('justo')} · Temprano: {cuenta('temprano')} · Tarde: {cuenta('tarde')} · Falladas: {cuenta('fallado')} · De más: {deMas}
      </p>
      {record !== null && <p class="text-sm font-bold text-ambar">Tu récord: {record} %</p>}
      {fallos.length > 0 && <p class="text-sm">Más fallos: {fallos.map(p => `compás ${p.compas} (${p.fallos})`).join(', ')}</p>}
      <div class="flex flex-wrap justify-center gap-2">
        {marcador.puntos > 0 && (
          <a class={`${BOTON} bg-turquesa text-fondo`} target="_blank" rel="noreferrer" href={enlaceSocialex('ruthebeat', marcador.puntos, `${puntaje(objetivos, deMas)} % · mejor combo ${marcador.mejor}`)}>
            Publicar en Socialex
          </a>
        )}
        <button type="button" class={`${BOTON} bg-ambar text-fondo`} onClick={alRepetir}>Otra vez</button>
        <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} onClick={alAjustar}>Cambiar ajustes</button>
      </div>
    </div>
  );
};
