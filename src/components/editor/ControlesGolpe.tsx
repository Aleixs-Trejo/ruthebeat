import { FUERZAS, MEDIDA, type Casilla, type Medida } from '../../lib/secuencia';
import { BOTON } from '../estilos';
import { SELECTOR } from './estilos';

export interface Golpe {
  fuerza: number;
  setFuerza: (valor: number) => void;
  flame: boolean;
  setFlame: (valor: boolean) => void;
  redoble: boolean;
  setRedoble: (valor: boolean) => void;
  tipoRedoble: NonNullable<Casilla['redoble']>;
  medida: Medida;
  elegirRedoble: (tipo: NonNullable<Casilla['redoble']>) => void;
  golpear: (cambio: Pick<Casilla, 'fuerza' | 'flame' | 'redoble'>) => void;
}

interface Props {
  bateria: boolean;
  golpe: Golpe;
}

export const ControlesGolpe = ({ bateria, golpe }: Props) => {
  const { fuerza, setFuerza, flame, setFlame, redoble, setRedoble, tipoRedoble, medida, elegirRedoble, golpear } = golpe;

  return (
      <div role="group" aria-label="Fuerza" class="flex flex-wrap gap-1">
        {FUERZAS.filter(f => bateria || f.valor >= 0.5).map(f => (
          <button key={f.valor} type="button" class={`${BOTON} ${fuerza === f.valor ? 'bg-ambar text-fondo' : 'bg-fondo text-white'}`} aria-pressed={fuerza === f.valor} onClick={() => {
            setFuerza(f.valor);
            golpear({ fuerza: f.valor });
          }}>
            {f.nombre}
          </button>
        ))}
        {bateria && (
          <>
            <button
              type="button"
              class={`${BOTON} ${flame ? 'bg-ambar text-fondo' : 'bg-fondo text-white'}`}
              aria-pressed={flame}
              title="Un golpe suave justo antes"
              onClick={() => {
                setFlame(!flame);
                golpear({ flame: !flame });
              }}
            >
              Flame
            </button>
            <button
              type="button"
              class={`${BOTON} ${redoble ? 'bg-ambar text-fondo' : 'bg-fondo text-white'}`}
              aria-pressed={redoble}
              title="Rebotes de baqueta"
              onClick={() => {
                setRedoble(!redoble);
                golpear({ redoble: redoble ? undefined : tipoRedoble });
              }}
            >
              Redoble
            </button>
            {redoble && (
              <>
                <select
                  class={SELECTOR}
                  aria-label="Tipo de redoble"
                  value={typeof tipoRedoble === 'object' ? 'medida' : tipoRedoble === true ? 'normal' : tipoRedoble}
                  onChange={e => {
                    const elegido = e.currentTarget.value;
                    elegirRedoble(elegido === 'medida' ? medida : elegido === 'cerrado' ? elegido : true);
                  }}
                >
                  <option value="cerrado">Cerrado</option>
                  <option value="normal">Medio</option>
                  <option value="medida">A medida</option>
                </select>
                {typeof tipoRedoble === 'object' && (
                  <>
                    {(['golpes', 'acento'] as const).map(campo => (
                      <label key={campo} class="flex items-center gap-2">
                        {campo === 'golpes' ? 'Golpes' : 'Acento %'}
                        <input
                          key={medida[campo]}
                          type="number"
                          inputMode="numeric"
                          {...MEDIDA[campo]}
                          class="min-h-10 w-16 rounded-md border border-black bg-fondo px-2 text-right text-base tabular-nums"
                          defaultValue={medida[campo]}
                          onFocus={e => e.currentTarget.value === '0' && (e.currentTarget.value = '')}
                          onBlur={e => {
                            const { min, max } = MEDIDA[campo];
                            const valor = Math.min(max, Math.max(min, Math.round(Number(e.currentTarget.value)) || min));
                            e.currentTarget.value = String(valor);
                            if (valor !== medida[campo]) elegirRedoble({ ...medida, [campo]: valor });
                          }}
                          onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
                        />
                      </label>
                    ))}
                    <select
                      class={SELECTOR}
                      aria-label="Extremo acentuado"
                      value={medida.final ? 'final' : 'inicio'}
                      onChange={e => elegirRedoble({ ...medida, final: e.currentTarget.value === 'final' ? true : undefined })}
                    >
                      <option value="inicio">Acento al inicio</option>
                      <option value="final">Acento al final</option>
                    </select>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
  );
};
