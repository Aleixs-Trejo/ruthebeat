import { Keyboard } from 'lucide-preact';
import { BOTON_ICONO } from './estilos';

const ATAJOS = [
  ['Espacio', 'Escuchar o pausar'],
  ['Ctrl + arrastrar', 'Seleccionar con un recuadro'],
  ['Ctrl + A', 'Seleccionar todo'],
  ['Ctrl + C / X / V', 'Copiar, cortar y pegar'],
  ['Ctrl + B', 'Duplicar a continuación'],
  ['Supr', 'Borrar la selección'],
  ['Flechas, Inicio, Fin', 'Moverse por la cuadrícula'],
  ['Enter', 'Poner o quitar la nota'],
  ['Clic derecho', 'Borrar una nota'],
  ['Shift + flechas', 'Alargar o acortar la nota o la selección'],
  ['Ctrl + Z / Y', 'Deshacer y rehacer'],
  ['Esc', 'Cancelar o cerrar'],
  ['?', 'Ver estos atajos'],
];

export const ID_ATAJOS = 'atajos';

// Solo donde hay teclado. El popover nativo se cierra solo al pulsar fuera.
export const Atajos = () => (
  <>
    <button type="button" popovertarget={ID_ATAJOS} class={`${BOTON_ICONO} hidden bg-fondo text-white sm:flex`} aria-label="Atajos de teclado" title="Atajos (?)">
      <Keyboard aria-hidden="true" size={18} />
    </button>
    <div id={ID_ATAJOS} popover="auto" class="m-auto max-h-[90dvh] overflow-auto rounded-lg border border-black bg-panel p-4 text-sm text-white">
      <h2 class="mb-2 font-bold">Atajos de teclado</h2>
      <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {ATAJOS.map(([tecla, que]) => (
          <div key={tecla} class="contents">
            <dt class="font-bold text-ambar">{tecla}</dt>
            <dd>{que}</dd>
          </div>
        ))}
      </dl>
    </div>
  </>
);
