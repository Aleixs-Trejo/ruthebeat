// Lo que queda por debajo no se oye.
const SILENCIO = 1e-4;

export const audible = (canales: Float32Array[]) => {
  let largo = canales[0]!.length;
  while (largo && canales.every(c => Math.abs(c[largo - 1]!) < SILENCIO)) largo--;
  return canales.map(c => c.subarray(0, largo));
};

// Suma un golpe a partir de `desde` (en muestras). `corte`: desde ahí se apaga, con constante `caida` en muestras.
export const sumarGolpe = (salida: Float32Array[], golpe: Float32Array[], desde: number, caida: number, corte = Infinity, nivel = 1) => {
  salida.forEach((canal, c) => {
    const origen = golpe[c]!;
    // Pasadas siete constantes ya no se oye.
    const fin = Math.min(origen.length, canal.length - desde, Math.max(0, corte - desde) + caida * 7);
    const apaga = Math.max(0, corte - desde);
    for (let i = 0; i < fin; i++) canal[desde + i]! += nivel * (i < apaga ? origen[i]! : origen[i]! * Math.exp((apaga - i) / caida));
  });
};
