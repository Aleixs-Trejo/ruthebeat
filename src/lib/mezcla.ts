// Lo que queda por debajo no se oye.
const SILENCIO = 1e-4;

export const audible = (canales: Float32Array[]) => {
  let largo = canales[0]!.length;
  while (largo && canales.every(c => Math.abs(c[largo - 1]!) < SILENCIO)) largo--;
  return canales.map(c => c.subarray(0, largo));
};

// Suma un golpe a partir de `desde` (en muestras). `corte`: desde ahí se apaga, con constante `caida` en muestras.
export const sumarGolpe = (salida: Float32Array[], golpe: Float32Array[], desde: number, caida: number, corte = Infinity, nivel = 1, tono = 1) => {
  salida.forEach((canal, c) => {
    const origen = golpe[c]!;
    // Pasadas siete constantes ya no se oye.
    const apaga = Math.max(0, corte - desde);
    const fin = Math.min(Math.floor((origen.length - 1) / tono) + 1, canal.length - desde, apaga + caida * 7);
    for (let i = 0; i < fin; i++) {
      const en = i * tono;
      const antes = Math.floor(en);
      const muestra = origen[antes]! + (en > antes ? (origen[antes + 1]! - origen[antes]!) * (en - antes) : 0);
      canal[desde + i]! += nivel * (i < apaga ? muestra : muestra * Math.exp((apaga - i) / caida));
    }
  });
};
