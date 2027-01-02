import { ZoomIn, ZoomOut } from 'lucide-preact';
import { barras, conPedal, type Secuencia } from '../../lib/secuencia';
import { BOTON, BOTON_ICONO } from '../estilos';
import { ControlesGolpe, type Golpe } from './ControlesGolpe';
import { ControlesSeleccion, type Seleccion } from './ControlesSeleccion';
import { ControlesTeclado, type Teclado } from './ControlesTeclado';
import { ZOOMS } from './estilos';

interface Props {
  bateria: boolean;
  secuencia: Secuencia;
  cambiar: (cambio: { secuencia: Secuencia }) => void;
  golpe: Golpe;
  teclado: Teclado;
  zoom: number;
  setZoom: (zoom: number) => void;
  seleccion: Seleccion;
}

export const PestanaNotas = ({ bateria, secuencia, cambiar, golpe, teclado, zoom, setZoom, seleccion }: Props) => {
  return (
    <div class="flex items-center gap-2 overflow-x-auto p-0.5 text-sm *:shrink-0 sm:flex-wrap">
      <ControlesGolpe bateria={bateria} golpe={golpe} />
      <button
        type="button"
        class={`${BOTON} ${secuencia.humanizar ? 'bg-ambar text-fondo' : 'bg-fondo text-white'}`}
        aria-pressed={!!secuencia.humanizar}
        title="Toda la pista suena menos mecánica: tiempo y fuerza varían apenas"
        onClick={() => cambiar({ secuencia: { ...secuencia, humanizar: secuencia.humanizar ? undefined : true } })}
      >
        Humanizar
      </button>
      {!bateria && (
        <button
          type="button"
          class={`${BOTON} ${secuencia.pedal ? 'bg-ambar text-fondo' : 'bg-fondo text-white'}`}
          aria-pressed={!!secuencia.pedal}
          title="Pisarlo en toda la pista, o quitarlo. Por tramos: en la franja bajo los compases"
          onClick={() => cambiar({ secuencia: conPedal(secuencia, secuencia.pedal ? [] : barras(secuencia).map(b => [b.inicio, b.inicio + b.largo])) })}
        >
          Pedal
        </button>
      )}
      {!bateria && <ControlesTeclado teclado={teclado} />}
      <button type="button" class={`${BOTON_ICONO} bg-fondo text-white disabled:opacity-40`} aria-label="Alejar la cuadrícula" title="Alejar" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}>
        <ZoomOut aria-hidden="true" size={18} />
      </button>
      <button type="button" class={`${BOTON_ICONO} bg-fondo text-white disabled:opacity-40`} aria-label="Acercar la cuadrícula" title="Acercar" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)}>
        <ZoomIn aria-hidden="true" size={18} />
      </button>
      <button
        type="button"
        class={`${BOTON} ${seleccion.seleccionando ? 'bg-turquesa text-fondo' : 'bg-fondo text-white'}`}
        aria-pressed={seleccion.seleccionando}
        title="En computadora también con Ctrl + arrastrar"
        onClick={seleccion.alSeleccionar}
      >
        Seleccionar
      </button>
      {(seleccion.seleccionando || seleccion.hay || seleccion.pegando || seleccion.hayCopia) && <ControlesSeleccion seleccion={seleccion} />}
    </div>
  );
};
