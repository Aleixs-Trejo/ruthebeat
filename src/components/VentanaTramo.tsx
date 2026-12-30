import type { LucideIcon } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { COMPASES_MAXIMOS } from '../lib/secuencia';
import { BOTON } from './estilos';

interface Props {
  nombre: string;
  titulo: string;
  Icono: LucideIcon;
  compases: number;
  // Hasta qué compás se propone al abrir.
  propuesto: number;
  conVeces?: boolean;
  disabled?: boolean;
  // Más campos, debajo de los compases.
  children?: ComponentChildren;
  // Lo que va a pasar, dicho antes de aceptar.
  aviso: (desde: number, hasta: number, veces: number) => string;
  alAceptar: (desde: number, hasta: number, veces: number) => void;
}

// Ventana para hacer algo sobre un tramo de compases.
export const VentanaTramo = ({ nombre, titulo, Icono, compases, propuesto, conVeces, disabled, children, aviso, alAceptar }: Props) => {
  const ventana = useRef<HTMLDialogElement>(null);
  // Texto: con el foco, los campos pueden quedar vacíos.
  const [campos, setCampos] = useState({ desde: '1', hasta: '1', veces: '1' });

  const numero = (texto: string, maximo: number) => Math.min(maximo, Math.max(1, Math.floor(Number(texto)) || 1));

  const campo = (clave: keyof typeof campos, etiqueta: string, maximo: number) => (
    <label class="flex items-center justify-between gap-2">
      {etiqueta}
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={maximo}
        class="min-h-10 w-20 rounded-md border border-black bg-fondo px-2 text-right text-base tabular-nums"
        value={campos[clave]}
        onInput={e => setCampos({ ...campos, [clave]: e.currentTarget.value })}
        onBlur={e => setCampos({ ...campos, [clave]: String(numero(e.currentTarget.value, maximo)) })}
      />
    </label>
  );

  const desde = numero(campos.desde, compases);
  const hasta = Math.max(desde, numero(campos.hasta, compases));
  const veces = numero(campos.veces, COMPASES_MAXIMOS);

  return (
    <>
      <button
        type="button"
        class={`${BOTON} bg-tecla-clara text-fondo`}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => {
          setCampos({ desde: '1', hasta: String(propuesto), veces: '1' });
          ventana.current!.showModal();
        }}
      >
        <Icono aria-hidden="true" size={18} />
        {nombre}
      </button>
      <dialog ref={ventana} aria-label={titulo} class="m-auto w-[92vw] max-w-xs rounded-xl border border-black bg-panel p-4 text-white backdrop:bg-black/60">
        <form
          method="dialog"
          class="flex flex-col gap-2"
          onSubmit={() => alAceptar(desde, hasta, veces)}
        >
          <p class="font-bold">{titulo}</p>
          {campo('desde', 'Del compás', compases)}
          {campo('hasta', 'Al compás', compases)}
          {conVeces && campo('veces', 'Veces', COMPASES_MAXIMOS)}
          {children}
          <p aria-live="polite" class="text-sm text-white/70">
            {aviso(desde, hasta, veces)}
          </p>
          <div class="mt-2 flex justify-center gap-2">
            <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} onClick={() => ventana.current!.close()}>Cancelar</button>
            <button type="submit" class={`${BOTON} bg-ambar text-fondo`}>{nombre}</button>
          </div>
        </form>
      </dialog>
    </>
  );
};
