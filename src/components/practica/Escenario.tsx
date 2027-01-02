import type { RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { escenaDe } from '../../lib/escena';
import type { Cuadro, Pintor } from './dibujar';

interface Props {
  pintor: Pintor;
  // Se pregunta en cada cuadro, sin volver a dibujar la interfaz.
  leer: () => Cuadro;
  // Los botones de los carriles: la pista termina justo encima y con su mismo ancho.
  base: RefObject<HTMLDivElement | null>;
}

export const Escenario = ({ pintor, leer, base }: Props) => {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const alDia = useRef(leer);
  alDia.current = leer;

  useEffect(() => {
    const canvas = lienzo.current!;
    const x = canvas.getContext('2d', { alpha: false });
    if (!x) return;
    let medida = '';
    let cuadro = 0;
    const pintar = () => {
      cuadro = requestAnimationFrame(pintar);
      const { clientWidth: ancho, clientHeight: alto } = canvas;
      if (!ancho || !alto) return;
      const densidad = Math.min(2, window.devicePixelRatio || 1);
      const pads = base.current;
      const toque = pads ? pads.offsetTop - 40 : alto - 128;
      const anchoPista = pads ? pads.offsetWidth : Math.min(ancho - 16, 768);
      const nueva = `${ancho}x${alto}@${densidad}/${toque}/${anchoPista}`;
      if (nueva !== medida) {
        medida = nueva;
        canvas.width = Math.round(ancho * densidad);
        canvas.height = Math.round(alto * densidad);
        pintor.medir(ancho, alto, densidad, escenaDe(ancho / 2, toque, anchoPista / 2, Math.min(toque - 80, Math.max(56, alto * 0.14))));
      }
      pintor.dibujar(x, alDia.current(), performance.now() / 1000);
    };
    pintar();
    return () => cancelAnimationFrame(cuadro);
  }, []);

  return <canvas ref={lienzo} class="absolute inset-0 size-full" aria-hidden="true" />;
};
