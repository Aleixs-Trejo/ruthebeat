import { confirmar } from '../stores/confirmacion';
import { useStore } from '@nanostores/preact';
import { Download, FolderOpen, Plus, Trash, Upload } from 'lucide-preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import { abrirArchivo, crearEjemplo, pendienteDeRespaldo, respaldar } from '../stores/archivo';
import { $ocupado, $proyectos, borrarProyecto, crearProyecto, rutaEstudio } from '../stores/estudio';
import { BOTON, BOTON_ICONO } from './estilos';

export const ListaProyectos = () => {
  const proyectos = useStore($proyectos);
  const [nombre, setNombre] = useState('');
  const ocupado = useStore($ocupado);
  const archivo = useRef<HTMLInputElement>(null);
  const pendiente = useMemo(() => !!proyectos?.length && pendienteDeRespaldo(proyectos), [proyectos]);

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
      <div class="flex flex-wrap justify-center gap-2">
        <button type="button" class={`${BOTON} bg-turquesa text-fondo`} disabled={ocupado} onClick={() => archivo.current!.click()}>
          <Upload aria-hidden="true" size={18} />
          Abrir archivo
        </button>
        {!!proyectos?.length && (
          <button type="button" class={`${BOTON} bg-panel text-white`} disabled={ocupado} onClick={() => void respaldar()}>
            <Download aria-hidden="true" size={18} />
            Respaldar todo
          </button>
        )}
      </div>
      {ocupado && <p class="text-center text-sm text-white/70" role="status">Trabajando…</p>}
      {pendiente && <p class="text-center text-sm text-ambar">Hace más de 7 días que no respaldas. Si borras los datos del navegador, se pierden tus canciones.</p>}
      <input
        ref={archivo}
        type="file"
        accept=".ruthebeat"
        class="hidden"
        onChange={e => {
          const elegido = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (elegido) void abrirArchivo(elegido);
        }}
      />
      {proyectos?.length === 0 && (
        <div class="flex flex-col items-center gap-2 text-center text-sm text-white/70">
          <p>Aún no tienes proyectos. Crea uno arriba o escucha primero uno ya armado.</p>
          <button type="button" class={`${BOTON} bg-ambar text-fondo`} disabled={ocupado} onClick={() => void crearEjemplo()}>
            Crear proyecto de ejemplo
          </button>
        </div>
      )}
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
              onClick={async () => (await confirmar(`¿Borrar «${p.nombre}» y sus pistas? No se puede recuperar.`, 'Borrar')) && void borrarProyecto(p.id)}
            >
              <Trash aria-hidden="true" size={18} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
