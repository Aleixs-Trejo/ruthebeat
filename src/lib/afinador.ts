import { nombreNota } from './piano';

const FRECUENCIA_MIN = 30;
const FRECUENCIA_MAX = 1500;

// Autocorrelación normalizada (método de McLeod). null: silencio o un sonido sin altura clara.
export const detectarFrecuencia = (muestras: Float32Array, frecuencia: number) => {
  const largo = muestras.length;
  let energia = 0;
  for (let i = 0; i < largo; i++) energia += muestras[i]! ** 2;
  if (Math.sqrt(energia / largo) < 0.01) return null;

  const hasta = Math.min(largo >> 1, Math.ceil(frecuencia / FRECUENCIA_MIN) + 1);
  const parecido = new Float32Array(hasta);
  for (let lag = 0; lag < hasta; lag++) {
    let cruzado = 0;
    let suma = 0;
    for (let i = 0; i < largo - lag; i++) {
      const a = muestras[i]!;
      const b = muestras[i + lag]!;
      cruzado += a * b;
      suma += a * a + b * b;
    }
    parecido[lag] = suma ? (2 * cruzado) / suma : 0;
  }

  // Picos después de que la señal deja de parecerse a sí misma sin desplazar.
  let lag = 1;
  while (lag < hasta && parecido[lag]! > 0) lag++;
  const picos: number[] = [];
  for (; lag < hasta - 1; lag++) if (parecido[lag]! > 0 && parecido[lag]! >= parecido[lag - 1]! && parecido[lag]! > parecido[lag + 1]!) picos.push(lag);
  const mayor = Math.max(0, ...picos.map(p => parecido[p]!));
  if (mayor < 0.8) return null;
  // El primero casi tan alto como el mayor: los siguientes son octavas más graves.
  const pico = picos.find(p => parecido[p]! >= mayor * 0.9)!;
  const [antes, en, despues] = [parecido[pico - 1]!, parecido[pico]!, parecido[pico + 1]!];
  const curva = antes - 2 * en + despues;
  const hz = frecuencia / (pico + (curva ? (antes - despues) / (2 * curva) : 0));
  return hz >= FRECUENCIA_MIN && hz <= FRECUENCIA_MAX ? hz : null;
};

// La nota más cercana y cuánto se desvía, en centésimas de semitono (La 4 = 440 Hz).
export const aNota = (hz: number) => {
  const exacto = 69 + 12 * Math.log2(hz / 440);
  const midi = Math.round(exacto);
  return { nombre: nombreNota(midi), centesimas: Math.round((exacto - midi) * 100) };
};
