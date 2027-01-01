import { expect, test } from 'bun:test';
import { desempaquetar, empaquetar } from './archivo';
import { proyectoDeEjemplo } from './ejemplo';

test('el ejemplo es un proyecto válido, con batería, bajo y teclado que suenan', () => {
  const proyecto = proyectoDeEjemplo();
  expect(desempaquetar(empaquetar(proyecto, [])).proyecto).toEqual(proyecto);
  expect(proyecto.pistas.map(p => p.kit ?? p.instrumento)).toEqual(['rock', 'bajo', 'piano-electrico']);
  for (const { notas, secuencia } of proyecto.pistas) {
    expect(secuencia!.compases).toBe(4);
    expect(notas!.length).toBe(secuencia!.casillas.length);
  }
});
