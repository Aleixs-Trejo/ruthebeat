import { CircleHelp } from 'lucide-preact';
import { useEffect, useRef } from 'preact/hooks';
import { BOTON, BOTON_ICONO } from './estilos';

const GUIAS = {
  estudio: {
    titulo: 'Cómo usar el Estudio',
    puntos: [
      'Crea pistas tocando (Teclado, Batería o Micrófono), escribiéndolas en la cuadrícula o importando un archivo.',
      'En cada pista ajustas volumen y paneo; en el teléfono, dentro de «Controles».',
      'Con «Practicar» tocas la pista encima de las demás y recibes un puntaje.',
      'La vista «Canción» muestra las pistas en el tiempo y permite repetir un tramo.',
      'Las flechas de deshacer (Ctrl+Z) recuperan una pista borrada o un ajuste.',
      'Todo se guarda en este dispositivo: descarga «Proyecto» para respaldarlo.',
    ],
  },
  editor: {
    titulo: 'Cómo usar el editor',
    puntos: [
      'Toca una casilla para poner o quitar una nota. En teclado, arrastra sobre ella para alargarla.',
      'Toca los números de arriba para mover la línea desde donde se escucha.',
      'Para elegir varias notas usa «Seleccionar», o Ctrl + arrastrar en la computadora.',
      'En teclado, arrastra en la franja «Pedal» para marcar dónde está pisado; toca un tramo para quitarlo.',
      'En «Compases» agregas, copias y borras compases, y cambias tresillos.',
      'Nada se guarda en el proyecto hasta pulsar «Guardar».',
    ],
  },
};

// Sale sola la primera vez; después, con el botón.
export const Ayuda = ({ de }: { de: keyof typeof GUIAS }) => {
  const ventana = useRef<HTMLDialogElement>(null);
  const { titulo, puntos } = GUIAS[de];

  useEffect(() => {
    const clave = `ruthebeat:ayuda:${de}`;
    // Con el almacenamiento bloqueado no se puede recordar: mejor no salir en cada visita.
    try {
      if (localStorage.getItem(clave)) return;
      localStorage.setItem(clave, '1');
    } catch {
      return;
    }
    // Después de que la ventana que la contiene se haya abierto.
    const cuadro = requestAnimationFrame(() => ventana.current?.showModal());
    return () => cancelAnimationFrame(cuadro);
  }, []);

  return (
    <>
      <button type="button" class={`${BOTON_ICONO} bg-fondo text-white`} aria-label="Ayuda" title="Ayuda" aria-haspopup="dialog" onClick={() => ventana.current!.showModal()}>
        <CircleHelp aria-hidden="true" size={18} />
      </button>
      <dialog ref={ventana} aria-label={titulo} class="m-auto max-h-[90dvh] w-[92vw] max-w-md overflow-y-auto rounded-xl border border-black bg-panel p-4 text-sm text-white backdrop:bg-black/60">
        <form method="dialog" class="flex flex-col gap-3">
          <p class="text-base font-bold">{titulo}</p>
          <ul class="flex list-disc flex-col gap-2 pl-5">
            {puntos.map(p => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <button type="submit" class={`${BOTON} self-center bg-ambar text-fondo`}>Entendido</button>
        </form>
      </dialog>
    </>
  );
};
