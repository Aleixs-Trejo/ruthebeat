import { useEffect, useRef } from 'preact/hooks';
import { leerOnda } from '../audio/motor';

export const Visualizador = () => {
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = lienzo.current!;
    const ctx = canvas.getContext('2d')!;
    ctx.strokeStyle = getComputedStyle(canvas).color;
    ctx.lineWidth = 3;
    let cuadro = 0;

    // shortcut: dibuja siempre, también en silencio; pausarlo si pesa en la batería del móvil.
    const dibujar = () => {
      const onda = leerOnda() as Float32Array | undefined;
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      ctx.beginPath();
      const puntos = onda?.length ?? 2;
      for (let i = 0; i < puntos; i++) {
        const x = (i / (puntos - 1)) * width;
        const y = height / 2 - (onda?.[i] ?? 0) * height * 0.9;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      cuadro = requestAnimationFrame(dibujar);
    };
    dibujar();
    return () => cancelAnimationFrame(cuadro);
  }, []);

  return <canvas ref={lienzo} width={600} height={80} class="h-16 w-full min-w-0 rounded-md border border-black bg-fondo text-turquesa" aria-hidden="true" />;
};
