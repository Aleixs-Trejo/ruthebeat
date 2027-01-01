import { Spline, Trash } from 'lucide-preact';
import { useRef, useState } from 'preact/hooks';
import { ordenarPuntos, PUNTOS_MAXIMOS } from '../lib/automacion';
import type { Pista } from '../lib/proyecto';
import { COMPASES_MAXIMOS } from '../lib/secuencia';
import { cambiarPista } from '../stores/estudio';
import { BOTON, BOTON_ICONO } from './estilos';

// Texto: con el foco, los campos pueden quedar vacíos.
type Fila = { compas: string; volumen: string; paneo: string };

const COLUMNAS = [
  { clave: 'compas', nombre: 'Compás', minimo: 1, maximo: COMPASES_MAXIMOS },
  { clave: 'volumen', nombre: 'Volumen', minimo: 0, maximo: 100 },
  { clave: 'paneo', nombre: 'Paneo', minimo: -100, maximo: 100 },
] as const;

const acotar = (texto: string, minimo: number, maximo: number) => Math.min(maximo, Math.max(minimo, Math.round(Number(texto)) || (minimo > 0 ? minimo : 0)));

export const Automatizar = ({ pista }: { pista: Pista }) => {
  const ventana = useRef<HTMLDialogElement>(null);
  const [filas, setFilas] = useState<Fila[]>([]);
  const cuantos = pista.puntos?.length ?? 0;

  const abrir = () => {
    setFilas((pista.puntos ?? []).map(p => ({ compas: String(p.compas + 1), volumen: String(p.volumen), paneo: String(p.paneo) })));
    ventana.current!.showModal();
  };

  const agregar = () => {
    const ultima = filas.at(-1);
    setFilas([...filas, ultima ? { ...ultima, compas: String(Math.min(COMPASES_MAXIMOS, Number(ultima.compas) + 4)) } : { compas: '1', volumen: String(pista.volumen), paneo: String(pista.paneo ?? 0) }]);
  };

  const guardar = () => {
    const puntos = ordenarPuntos(
      filas.map(f => ({ compas: acotar(f.compas, 1, COMPASES_MAXIMOS) - 1, volumen: acotar(f.volumen, 0, 100), paneo: acotar(f.paneo, -100, 100) })),
    );
    void cambiarPista(pista.id, { puntos: puntos.length ? puntos : undefined });
  };

  return (
    <>
      <button type="button" class={`${BOTON} mt-1 w-full ${cuantos ? 'bg-azul text-fondo' : 'bg-fondo text-white'}`} aria-haspopup="dialog" onClick={abrir}>
        <Spline aria-hidden="true" size={18} />
        {cuantos ? `Automatizado (${cuantos})` : 'Automatizar'}
      </button>
      <dialog ref={ventana} aria-label={`Automatizar ${pista.nombre}`} class="m-auto max-h-[90dvh] w-[92vw] max-w-sm overflow-y-auto rounded-xl border border-black bg-panel p-4 text-white backdrop:bg-black/60">
        <form method="dialog" class="flex flex-col gap-2" onSubmit={guardar}>
          <p class="font-bold">Volumen y paneo por compás</p>
          <p class="text-sm text-white/70">Reemplazan a los controles de la pista. Entre un punto y otro el cambio es suave. Paneo: -100 izquierda, 100 derecha.</p>
          {filas.length > 0 && (
            <div class="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2 text-sm">
              {COLUMNAS.map(c => (
                <span key={c.clave} class="text-center font-bold">{c.nombre}</span>
              ))}
              <span />
              {filas.map((fila, i) => (
                <>
                  {COLUMNAS.map(({ clave, nombre, minimo, maximo }) => (
                    <input
                      key={`${i}-${clave}`}
                      // El teclado numérico de iPhone no tiene signo menos.
                      type="number"
                      inputMode={minimo < 0 ? 'text' : 'numeric'}
                      aria-label={`${nombre} del punto ${i + 1}`}
                      min={minimo}
                      max={maximo}
                      class="min-h-10 w-full min-w-0 rounded-md border border-black bg-fondo px-2 text-right text-base tabular-nums"
                      value={fila[clave]}
                      onFocus={e => fila[clave] === '0' && (e.currentTarget.value = '')}
                      onInput={e => setFilas(filas.map((f, n) => (n === i ? { ...f, [clave]: e.currentTarget.value } : f)))}
                      onBlur={e => {
                        const valor = String(acotar(e.currentTarget.value, minimo, maximo));
                        e.currentTarget.value = valor;
                        setFilas(actuales => actuales.map((f, n) => (n === i ? { ...f, [clave]: valor } : f)));
                      }}
                    />
                  ))}
                  <button type="button" class={`${BOTON_ICONO} bg-tecla-clara text-fondo`} aria-label={`Quitar el punto ${i + 1}`} onClick={() => setFilas(filas.filter((_, n) => n !== i))}>
                    <Trash aria-hidden="true" size={16} />
                  </button>
                </>
              ))}
            </div>
          )}
          <button type="button" class={`${BOTON} bg-turquesa text-fondo`} disabled={filas.length >= PUNTOS_MAXIMOS} onClick={agregar}>
            Agregar punto
          </button>
          <div class="mt-2 flex justify-center gap-2">
            <button type="button" class={`${BOTON} bg-tecla-clara text-fondo`} onClick={() => ventana.current!.close()}>Cancelar</button>
            <button type="submit" class={`${BOTON} bg-ambar text-fondo`}>Guardar</button>
          </div>
        </form>
      </dialog>
    </>
  );
};
