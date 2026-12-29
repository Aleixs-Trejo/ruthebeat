import { Mp3Encoder } from '@breezystack/lamejs';
import { aEntero } from './grabacion';

const MUESTRAS_POR_CUADRO = 1152;

export const codificarMp3 = async (canales: Float32Array[], frecuencia: number) => {
  const codificador = new Mp3Encoder(2, frecuencia, 192);
  const [izquierda, derecha = izquierda] = canales as [Float32Array, Float32Array?];
  const partes: BlobPart[] = [];
  const agregar = (parte: Uint8Array) => parte.length && partes.push(new Uint8Array(parte));
  const cuadro = (canal: Float32Array, desde: number) => Int16Array.from(canal.subarray(desde, desde + MUESTRAS_POR_CUADRO), aEntero);

  for (let i = 0; i < izquierda.length; i += MUESTRAS_POR_CUADRO) {
    agregar(codificador.encodeBuffer(cuadro(izquierda, i), cuadro(derecha!, i)));
    // Cede el hilo cada tanto para que la pantalla no se congele.
    if (i % (MUESTRAS_POR_CUADRO * 200) === 0) await new Promise(seguir => setTimeout(seguir));
  }
  agregar(codificador.flush());
  return partes;
};
