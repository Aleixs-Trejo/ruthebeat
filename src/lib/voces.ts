interface Salida {
  atacar: (midi: number, fuerza: number) => void;
  soltar: (midi: number) => void;
}

// Cada "fuente" es un dedo, el mouse o una tecla física; varias pueden pulsar la misma nota.
export const crearVoces = ({ atacar, soltar }: Salida) => {
  const fuentes = new Map<string, number>();
  const sonando = new Set<number>();
  let conPedal = false;

  const pulsada = (midi: number) => [...fuentes.values()].includes(midi);

  const callar = (midi: number) => {
    if (conPedal || pulsada(midi) || !sonando.delete(midi)) return;
    soltar(midi);
  };

  const levantar = (fuente: string) => {
    const midi = fuentes.get(fuente);
    if (midi === undefined) return;
    fuentes.delete(fuente);
    callar(midi);
  };

  return {
    pulsar: (fuente: string, midi: number, fuerza = 1) => {
      if (fuentes.get(fuente) === midi) return;
      levantar(fuente);
      fuentes.set(fuente, midi);
      if (sonando.has(midi)) soltar(midi);
      sonando.add(midi);
      atacar(midi, fuerza);
    },
    levantar,
    sustain: (activo: boolean) => {
      conPedal = activo;
      if (!activo) [...sonando].forEach(callar);
    },
    soltarTodo: () => {
      fuentes.clear();
      sonando.forEach(soltar);
      sonando.clear();
    },
    pulsadas: () => [...new Set(fuentes.values())],
  };
};
