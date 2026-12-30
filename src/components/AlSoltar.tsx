interface Ajuste {
  etiqueta: string;
  valor: number;
  minimo: number;
  maximo: number;
  paso: number;
  unidad?: string;
  // Cómo se lee el valor, si no basta con la unidad.
  texto?: (valor: number) => string;
  // Además del deslizador, un campo para teclear el valor.
  escribible?: boolean;
  alAplicar: (valor: number) => void;
}

export const AlSoltar = ({ etiqueta, valor, minimo, maximo, paso, unidad, texto = v => `${v} ${unidad}`, escribible, alAplicar }: Ajuste) => {
  const teclear = (campo: HTMLInputElement) => {
    const nuevo = Math.min(maximo, Math.max(minimo, Math.round(Number(campo.value) || 0)));
    campo.value = String(nuevo);
    if (nuevo !== valor) alAplicar(nuevo);
  };

  return (
    <div class="flex min-h-8 items-center gap-2 text-sm">
      <span class="w-16 shrink-0" aria-hidden="true">{etiqueta}</span>
      <input type="range" class="min-w-0 flex-1 accent-ambar" aria-label={etiqueta} min={minimo} max={maximo} step={paso} value={valor} aria-valuetext={texto(valor)} onChange={e => alAplicar(Number(e.currentTarget.value))} />
      {escribible ? (
        <span class="flex shrink-0 items-center gap-1">
          <input
            // Se vuelve a crear al cambiar el valor desde el deslizador.
            key={valor}
            type="number"
            aria-label={`${etiqueta} en ${unidad}`}
            class="min-h-9 w-20 rounded-md border border-black bg-fondo px-2 text-right text-base tabular-nums"
            min={minimo}
            max={maximo}
            defaultValue={valor}
            onFocus={e => valor === 0 && (e.currentTarget.value = '')}
            onBlur={e => teclear(e.currentTarget)}
            onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
          />
          {unidad}
        </span>
      ) : (
        <span class="w-16 shrink-0 text-right tabular-nums">
          {texto(valor)}
        </span>
      )}
    </div>
  );
};
