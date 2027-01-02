import { expect, test } from 'bun:test';
import { $pasos, anotar, deshacerPaso, olvidarPasos, rehacerPaso } from './pasos';

const paso = (registro: string[], n: number) => ({ deshacer: async () => void registro.push(`-${n}`), rehacer: async () => void registro.push(`+${n}`) });

test('deshace del último al primero y rehace en orden; un cambio nuevo olvida lo deshecho', async () => {
  olvidarPasos();
  const registro: string[] = [];
  anotar(paso(registro, 1));
  anotar(paso(registro, 2));
  await deshacerPaso();
  await deshacerPaso();
  await deshacerPaso();
  await rehacerPaso();
  anotar(paso(registro, 3));
  await rehacerPaso();
  expect(registro).toEqual(['-2', '-1', '+1']);
  expect($pasos.get().pasado).toHaveLength(2);
});

test('mientras uno corre no entra otro', async () => {
  olvidarPasos();
  const registro: string[] = [];
  anotar(paso(registro, 1));
  anotar(paso(registro, 2));
  await Promise.all([deshacerPaso(), deshacerPaso()]);
  expect(registro).toEqual(['-2']);
});
