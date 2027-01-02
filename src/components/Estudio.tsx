import { useStore } from '@nanostores/preact';
import { ChevronLeft } from 'lucide-preact';
import { useEffect } from 'preact/hooks';
import { $proyecto, cargarEstudio, detener, rutaEstudio } from '../stores/estudio';
import { Ayuda } from './Ayuda';
import { BOTON } from './estilos';
import { ListaProyectos } from './ListaProyectos';
import { Confirmacion } from './Confirmacion';
import { Toaster } from './Toaster';
import { VistaProyecto } from './VistaProyecto';

export default function Estudio() {
  const proyecto = useStore($proyecto);

  useEffect(() => {
    void cargarEstudio(new URLSearchParams(location.search).get('proyecto'));
    // Al volver con "atrás" el navegador puede restaurar la página sin las pistas nuevas.
    const alVolver = (e: PageTransitionEvent) => e.persisted && location.reload();
    window.addEventListener('pageshow', alVolver);
    return () => {
      window.removeEventListener('pageshow', alVolver);
      detener();
    };
  }, []);

  return (
    <>
      <nav aria-label="Navegación" class="mb-3 flex items-center justify-between">
        <a href={proyecto ? rutaEstudio() : import.meta.env.BASE_URL} class={`${BOTON} bg-azul text-fondo`}>
          <ChevronLeft aria-hidden="true" size={18} />
          {proyecto ? 'Proyectos' : 'Volver'}
        </a>
        <div class="flex items-center gap-2">
          <h1 class="text-xl font-bold">Estudio</h1>
          <Ayuda de="estudio" alEntrar={!!proyecto} />
        </div>
      </nav>
      {proyecto ? <VistaProyecto proyecto={proyecto} /> : <ListaProyectos />}
      <Toaster />
      <Confirmacion />
    </>
  );
}
