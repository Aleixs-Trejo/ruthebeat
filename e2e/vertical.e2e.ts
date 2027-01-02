import { expect, hidratada, sinDesborde, test } from './comunes';

test('en vertical: teclas altas y pads por defecto, sin pisar lo elegido', async ({ page, viewport }) => {
  const vertical = viewport!.height > viewport!.width;
  await page.goto('/keyboard/');
  await hidratada(page);
  const tecla = (await page.getByRole('button', { name: 'C4', exact: true }).last().boundingBox())!;
  if (vertical) expect(tecla.height).toBeGreaterThan(400);
  await sinDesborde(page);
  await page.screenshot({ path: `test-results/teclado-${test.info().project.name}.png` });

  await page.goto('/drums/');
  await hidratada(page);
  await expect(page.getByRole('button', { name: vertical ? 'Ver batería' : 'Ver pads' })).toBeVisible();
  await sinDesborde(page);
  await page.screenshot({ path: `test-results/bateria-${test.info().project.name}.png` });
  await page.getByRole('button', { name: vertical ? 'Ver batería' : 'Ver pads' }).click();
  await page.reload();
  await hidratada(page);
  await expect(page.getByRole('button', { name: vertical ? 'Ver pads' : 'Ver batería' })).toBeVisible();
});
