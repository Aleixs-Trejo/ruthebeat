// Semitonos desde la tónica.
export const ESCALAS = {
  mayor: { nombre: 'Mayor', grados: [0, 2, 4, 5, 7, 9, 11] },
  menor: { nombre: 'Menor', grados: [0, 2, 3, 5, 7, 8, 10] },
  pentaMayor: { nombre: 'Pentatónica mayor', grados: [0, 2, 4, 7, 9] },
  pentaMenor: { nombre: 'Pentatónica menor', grados: [0, 3, 5, 7, 10] },
  blues: { nombre: 'Blues', grados: [0, 3, 5, 6, 7, 10] },
} as const;

export type IdEscala = keyof typeof ESCALAS;

export const lugarEnEscala = (midi: number, tonica: number, escala: IdEscala) => {
  const grado = (((midi - tonica) % 12) + 12) % 12;
  if (!grado) return 'tonica';
  return (ESCALAS[escala].grados as readonly number[]).includes(grado) ? 'dentro' : 'fuera';
};
