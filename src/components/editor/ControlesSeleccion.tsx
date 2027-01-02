import { BOTON } from '../estilos';

export interface Seleccion {
  seleccionando: boolean;
  alSeleccionar: () => void;
  hay: boolean;
  hayCopia: boolean;
  pegando: boolean;
  copia: () => void;
  cortar: () => void;
  empezarPegado: () => void;
  duplicar: () => void;
  borrar: () => void;
  // Solo teclado: las notas de batería no tienen largo.
  estirar?: (sentido: 1 | -1) => void;
}

interface Props {
  seleccion: Seleccion;
}

export const ControlesSeleccion = ({ seleccion }: Props) => {
  const { hay, hayCopia, pegando, copia, cortar, empezarPegado, duplicar, borrar, estirar } = seleccion;

  return (
    <div role="group" aria-label="Notas seleccionadas" class="flex flex-wrap items-center gap-1 sm:ml-2">
      {[
        { nombre: 'Copiar', atajo: 'Ctrl+C', hacer: copia, falta: !hay },
        { nombre: 'Cortar', atajo: 'Ctrl+X', hacer: cortar, falta: !hay },
        { nombre: 'Pegar', atajo: 'Ctrl+V', hacer: empezarPegado, falta: !hayCopia },
        { nombre: 'Duplicar', atajo: 'Ctrl+B', hacer: duplicar, falta: !hay },
        { nombre: 'Borrar', atajo: 'Supr', hacer: borrar, falta: !hay },
        ...(estirar
          ? [
              { nombre: 'Más corto', atajo: 'Shift + flecha izquierda', hacer: () => estirar(-1), falta: !hay },
              { nombre: 'Más largo', atajo: 'Shift + flecha derecha', hacer: () => estirar(1), falta: !hay },
            ]
          : []),
      ].map(a => (
        <button key={a.nombre} type="button" class={`${BOTON} bg-tecla-clara text-fondo`} title={a.atajo} disabled={a.falta} onClick={() => a.hacer()}>
          {a.nombre}
        </button>
      ))}
      {pegando && <span class="text-white/70">Toca dónde pegar.</span>}
    </div>
  );
};
