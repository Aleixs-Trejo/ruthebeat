import { useStore } from '@nanostores/preact';
import { FolderOpen, Plus, Trash } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { $proyectos, borrarProyecto, crearProyecto, rutaEstudio } from '../stores/estudio';
import { BOTON, BOTON_ICONO } from './estilos';

export const ListaProyectos = () => {
  const proyectos = useStore($proyectos);
  const [nombre, setNombre] = useState('');

  return (
    <div class="flex flex-col gap-4">
      <form
        class="flex gap-2"
        onSubmit={e => {
          e.preventDefault();
          void crearProyecto(nombre);
        }}
      >
        <input
          type="text"
          aria-label="Nombre del proyecto nuevo"
          placeholder="Mi canción"
          maxLength={60}
          autoComplete="off"
          class="min-h-10 min-w-0 flex-1 rounded-md border border-black bg-tecla-clara px-2 text-base text-fondo"
          value={nombre}
          onInput={e => setNombre(e.currentTarget.value)}
        />
        <button type="submit" class={`${BOTON} bg-rosa text-fondo`}>
          <Plus aria-hidden="true" size={18} />
          Crear
        </button>
      </form>
      {proyectos?.length === 0 && <p class="text-center text-sm text-white/70">Aún no tienes proyectos.</p>}
      <ul class="flex flex-col gap-2">
        {proyectos?.map(p => (
          <li key={p.id} class="flex items-center gap-2 rounded-lg border border-black bg-panel p-2">
            <a href={rutaEstudio(p.id)} class="flex min-h-10 min-w-0 flex-1 items-center gap-2 font-bold">
              <FolderOpen aria-hidden="true" size={20} class="shrink-0 text-turquesa" />
              <span class="truncate">{p.nombre}</span>
              <span class="ml-auto shrink-0 text-xs font-normal text-white/60">
                {p.pistas.length} {p.pistas.length === 1 ? 'pista' : 'pistas'}
              </span>
            </a>
            <button
              type="button"
              class={`${BOTON_ICONO} bg-tecla-clara text-fondo`}
              aria-label={`Borrar ${p.nombre}`}
              title="Borrar"
              onClick={() => confirm(`¿Borrar «${p.nombre}» y sus pistas? No se puede recuperar.`) && void borrarProyecto(p.id)}
            >
              <Trash aria-hidden="true" size={18} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
