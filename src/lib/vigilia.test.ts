import { expect, test } from 'bun:test';
import { crearVigilia } from './vigilia';

const falsa = () => {
  const pedidos: { released: boolean; release: () => Promise<void> }[] = [];
  const vigilia = crearVigilia(async () => {
    const bloqueo = { released: false, release: async () => void (bloqueo.released = true) };
    pedidos.push(bloqueo);
    return bloqueo;
  });
  return { pedidos, vigilia };
};

test('un solo bloqueo mientras alguien lo retenga', async () => {
  const { pedidos, vigilia } = falsa();
  const uno = vigilia.retener();
  await Bun.sleep(0);
  const dos = vigilia.retener();
  uno();
  uno();
  expect(pedidos.length).toBe(1);
  expect(pedidos[0]!.released).toBe(false);
  dos();
  expect(pedidos[0]!.released).toBe(true);
});

test('se pide de nuevo si el navegador lo soltó', async () => {
  const { pedidos, vigilia } = falsa();
  const soltar = vigilia.retener();
  await Bun.sleep(0);
  // Así queda al ocultar la pestaña.
  pedidos[0]!.released = true;
  await vigilia.renovar();
  expect(pedidos.length).toBe(2);
  soltar();
  await vigilia.renovar();
  expect(pedidos.length).toBe(2);
});

test('soltar antes de que llegue el bloqueo, y un navegador que lo niega', async () => {
  const { pedidos, vigilia } = falsa();
  vigilia.retener()();
  await Bun.sleep(0);
  expect(pedidos[0]!.released).toBe(true);
  const negada = crearVigilia(() => Promise.reject(new Error('sin permiso')));
  negada.retener()();
  await negada.renovar();
});
