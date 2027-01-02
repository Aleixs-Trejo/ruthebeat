const BLOQUE = 4;

// Qué compases dibujar: los que se ven más un bloque a cada lado. inicios: dónde empieza cada uno y, al final, el ancho total.
export const tramoVisible = (inicios: number[], desplazado: number, ancho: number): [number, number] => {
  const total = inicios.length - 1;
  const en = (x: number) => Math.max(0, Math.min(total - 1, inicios.findLastIndex(i => i <= x)));
  const desde = Math.max(0, (Math.floor(en(desplazado) / BLOQUE) - 1) * BLOQUE);
  const hasta = Math.min(total, (Math.floor(en(desplazado + ancho) / BLOQUE) + 2) * BLOQUE);
  return [desde, hasta];
};
