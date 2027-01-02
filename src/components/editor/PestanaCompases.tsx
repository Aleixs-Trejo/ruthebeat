import { Eraser, Plus, Repeat } from 'lucide-preact';
import { patronesPara, type Patron } from '../../lib/patrones';
import { COMPASES_MAXIMOS, compasesEscritos, fijarCompases, limpiarCompases, secuenciaVacia, type Division, type Secuencia } from '../../lib/secuencia';
import { BOTON } from '../estilos';
import { VentanaTramo } from '../VentanaTramo';
import { SELECTOR } from './estilos';

const MODOS: { valor: Division | null; nombre: string }[] = [
  { valor: null, nombre: 'Mover línea' },
  { valor: 4, nombre: 'Semicorcheas' },
  { valor: 3, nombre: 'Tresillo' },
  { valor: 6, nombre: 'Seisillo' },
];

interface Props {
  bateria: boolean;
  secuencia: Secuencia;
  cambiar: (cambio: { secuencia: Secuencia }) => void;
  cambiarCompases: (compases: number) => Promise<boolean>;
  repetir: (desde: number, hasta: number, veces: number) => void;
  usarPatron: (patron: Patron) => Promise<void>;
  seleccionando: boolean;
  setSeleccionando: (valor: boolean) => void;
  modo: Division | null;
  setModo: (modo: Division | null) => void;
}

export const PestanaCompases = ({ bateria, secuencia, cambiar, cambiarCompases, repetir, usarPatron, seleccionando, setSeleccionando, modo, setModo }: Props) => {
  return (
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <label class="flex items-center gap-2">
            Compases
            <input
              key={secuencia.compases}
              type="number"
              inputMode="numeric"
              min={1}
              max={COMPASES_MAXIMOS}
              class="min-h-10 w-16 rounded-md border border-black bg-fondo px-2 text-right text-base tabular-nums"
              defaultValue={secuencia.compases}
              onBlur={async e => {
                const campo = e.currentTarget;
                const compases = fijarCompases(secuenciaVacia(), Number(campo.value)).compases;
                campo.value = String(compases);
                if (compases !== secuencia.compases && !(await cambiarCompases(compases))) campo.value = String(secuencia.compases);
              }}
              onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
            />
          </label>
          <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} disabled={secuencia.compases >= COMPASES_MAXIMOS} onClick={() => cambiarCompases(secuencia.compases + 1)}>
            <Plus aria-hidden="true" size={18} />
            Compás
          </button>
          {bateria && patronesPara(secuencia).length > 0 && (
            <select
              class={SELECTOR}
              aria-label="Patrón de partida"
              value=""
              onChange={e => {
                const campo = e.currentTarget;
                const patron = patronesPara(secuencia).find(p => p.id === campo.value);
                campo.value = '';
                if (patron) void usarPatron(patron);
              }}
            >
              <option value="" disabled>Patrón…</option>
              {patronesPara(secuencia).map(p => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
          )}
          <VentanaTramo
            nombre="Repetir"
            titulo="Copiar a continuación"
            Icono={Repeat}
            compases={secuencia.compases}
            propuesto={compasesEscritos(secuencia)}
            conVeces
            aviso={(desde, hasta, veces) => {
              // Mismo tope que al copiar: no pasar de la pista más larga.
              const tramo = hasta - desde + 1;
              const copias = Math.min(veces, Math.floor((COMPASES_MAXIMOS - hasta) / tramo));
              return copias < 1 ? `No caben más: el máximo son ${COMPASES_MAXIMOS} compases.` : `La copia quedará del compás ${hasta + 1} al ${hasta + copias * tramo}.`;
            }}
            alAceptar={repetir}
          />
          <VentanaTramo
            nombre="Limpiar"
            titulo="Borrar notas"
            Icono={Eraser}
            compases={secuencia.compases}
            propuesto={secuencia.compases}
            aviso={(desde, hasta) => `Se borrarán las notas del compás ${desde} al ${hasta}${hasta === secuencia.compases ? ' (el final)' : ''}.`}
            alAceptar={(desde, hasta) => cambiar({ secuencia: limpiarCompases(secuencia, desde, hasta) })}
          />
          <div role="group" aria-label="Qué hace la regla" class="flex flex-wrap items-center gap-1">
            {MODOS.map(m => (
              <button key={m.nombre} type="button" class={`${BOTON} ${!seleccionando && modo === m.valor ? 'bg-turquesa text-fondo' : 'bg-fondo text-white'}`} aria-pressed={!seleccionando && modo === m.valor} onClick={() => {
                setModo(m.valor);
                setSeleccionando(false);
              }}>
                {m.nombre}
              </button>
            ))}
            {modo && <span class="text-white/70">Toca los números de arriba de la cuadrícula.</span>}
          </div>
        </div>
  );
};
