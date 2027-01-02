import { expect, test } from 'bun:test';
import { ajustar, crearRegistro, notasEnTramo } from './notas';

test('ajustar lleva el inicio a la línea más cercana y conserva la duración', () => {
  const notas = [{ inicio: 0.46, duracion: 0.2, midi: 60 }, { inicio: 0.1, duracion: 1, midi: 62 }];
  expect(ajustar(notas, 120, 1).map(n => [n.inicio, n.duracion])).toEqual([[0.5, 0.2], [0, 1]]);
  expect(ajustar(notas, 120, 4).map(n => n.inicio)).toEqual([0.5, 0.125]);
});

test('sin BPM o sin división no se toca', () => {
  const notas = [{ inicio: 0.46, duracion: 0.2, midi: 60 }];
  expect(ajustar(notas, null, 2)).toEqual(notas);
  expect(ajustar(notas, 120, 0)).toEqual(notas);
});

test('el registro cierra las notas sueltas, repetidas y pendientes', () => {
  const registro = crearRegistro();
  registro.atacar(60, 1);
  registro.atacar(62, 1.5);
  registro.soltar(60, 2);
  registro.atacar(62, 3);
  registro.golpe('caja', 0.8, 3.5);
  registro.soltar(99, 4);
  expect(registro.cerrar(5)).toEqual([
    { midi: 60, inicio: 1, duracion: 1 },
    { midi: 62, inicio: 1.5, duracion: 1.5 },
    { midi: 62, inicio: 3, duracion: 2 },
    { pieza: 'caja', fuerza: 0.8, inicio: 3.5, duracion: 0 },
  ]);
});

test('el recorte descarta lo de fuera y acorta lo que se pasa', () => {
  const nota = (inicio: number, duracion: number) => ({ inicio, duracion, midi: 60 });
  expect(notasEnTramo([nota(-0.05, 0.5), nota(-1, 0.5), nota(1, 5), nota(3, 1)], 0, 2)).toEqual([nota(0, 0.5), nota(1, 1)]);
  expect(notasEnTramo([nota(0.5, 1), nota(1.5, 1)], 1, 2)).toEqual([nota(1.5, 0.5)]);
});

test('la grabación guarda la fuerza solo si no es la normal', () => {
  const registro = crearRegistro();
  registro.atacar(60, 0, 0.4);
  registro.atacar(62, 0, 1);
  expect(registro.cerrar(1)).toEqual([{ midi: 60, inicio: 0, duracion: 1, fuerza: 0.4 }, { midi: 62, inicio: 0, duracion: 1 }]);
});
