import { expect, hidratada, sinDesborde, test } from './comunes';

test('practicar un tramo lento, ver el resultado y repetir', async ({ page }) => {
  await page.goto('/studio/');
  await hidratada(page);
  await page.getByRole('button', { name: 'Crear proyecto de ejemplo' }).click();
  await expect(page.getByRole('listitem').first()).toBeVisible();
  const controles = page.getByRole('button', { name: 'Controles' }).first();
  if (await controles.isVisible()) await controles.click();
  await page.getByRole('button', { name: 'Practicar' }).first().click();
  const ventana = page.getByRole('dialog', { name: /^Practicar/ });
  await ventana.getByRole('button', { name: '50 %' }).click();
  await ventana.getByLabel('Hasta').fill('1');
  await ventana.getByLabel('Hasta').blur();
  await sinDesborde(page);
  await page.screenshot({ path: `test-results/practica-${test.info().project.name}.png` });
  await ventana.getByRole('button', { name: 'Empezar' }).click();
  await expect(ventana.getByText(/Falladas: \d/)).toBeVisible({ timeout: 30_000 });
  await expect(ventana.getByText(/Más fallos: compás 1/)).toBeVisible();
  await sinDesborde(page);

  await ventana.getByRole('button', { name: 'Cambiar ajustes' }).click();
  await ventana.getByLabel('Repetir el tramo').check();
  await ventana.getByRole('button', { name: 'Empezar' }).click();
  await expect(ventana.getByText(/Anterior: \d+ %/)).toBeVisible({ timeout: 30_000 });
  await ventana.getByRole('button', { name: 'Salir' }).click();
  await expect(ventana).toBeHidden();
});
