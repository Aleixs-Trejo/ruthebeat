import { ChevronDown } from 'lucide-preact';
import { GUIAS, type RutaAyuda, type Tema } from '../../lib/ayuda';

const base = import.meta.env.BASE_URL;
const imagen = (id: string, pantalla: 'movil' | 'escritorio') => `${base}ayuda/${id}-${pantalla}.webp`;

// Cada tema plegado: se encuentra rápido y su captura se descarga solo al abrirlo.
export const Temas = ({ de }: { de: RutaAyuda }) => (
  <div class="flex flex-col gap-2">
    {(GUIAS[de].temas as Tema[]).map(({ id, titulo, texto, soloEscritorio }, i) => (
      <details key={id} class="group rounded-lg border border-black bg-fondo" open={i === 0}>
        <summary class="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 font-bold">
          {titulo}
          <ChevronDown aria-hidden="true" size={18} class="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div class="flex flex-col gap-2 px-3 pb-3">
          <p class="text-white/80">{texto}</p>
          {/* La imagen va en una caja: el estilo global de img anula las clases de ancho. */}
          <div class={`mx-auto w-full overflow-hidden rounded-md border border-black ${soloEscritorio ? 'hidden md:block' : 'max-w-72 md:max-w-none'}`}>
            <picture>
              {!soloEscritorio && <source media="(min-width: 768px)" srcset={imagen(id, 'escritorio')} />}
              <img src={imagen(id, soloEscritorio ? 'escritorio' : 'movil')} alt={`Captura con «${titulo}» resaltado`} loading="lazy" />
            </picture>
          </div>
        </div>
      </details>
    ))}
  </div>
);
