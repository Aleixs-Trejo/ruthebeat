import { expect, hidratada, sinDesborde, test } from './comunes';

// Las imágenes van diferidas: hay que traerlas a la vista para saber si cargan.
const cargada = async (imagen: import('@playwright/test').Locator) => {
  await imagen.scrollIntoViewIfNeeded();
  await expect.poll(() => imagen.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
};

for (const [ruta, titulo] of [['keyboard', 'Cómo usar el Teclado'], ['drums', 'Cómo usar la Batería'], ['tuner', 'Cómo usar el Afinador'], ['studio', 'Cómo usar el Estudio']] as const) {
  test(`${ruta} tiene su ayuda con capturas`, async ({ page }) => {
    await page.goto(`/${ruta}/`);
    await hidratada(page);
    await page.getByRole('button', { name: 'Ayuda', exact: true }).click();
    const ventana = page.getByRole('dialog', { name: titulo });
    await cargada(ventana.locator('img').first());
    await sinDesborde(page);
    await ventana.getByRole('button', { name: 'Cerrar' }).click();
    await expect(ventana).toBeHidden();
  });
}

test('desde el inicio se llega a la guía completa', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /^Ayuda/ }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(6);
  // Se abren todos: ninguna captura puede faltar ni desbordar.
  await page.locator('details').evaluateAll(d => d.forEach(e => ((e as HTMLDetailsElement).open = true)));
  for (const imagen of await page.locator('img:visible').all()) await cargada(imagen);
  await sinDesborde(page);
});
