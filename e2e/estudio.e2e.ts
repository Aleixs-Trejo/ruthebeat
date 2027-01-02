import { crearProyecto, expect, hidratada, sinDesborde, test } from './comunes';

test('proyecto de ejemplo: abre, suena y cambia de vista', async ({ page }) => {
  await page.goto('/studio/');
  await hidratada(page);
  await page.getByRole('button', { name: 'Crear proyecto de ejemplo' }).click();
  await page.getByRole('button', { name: 'Reproducir' }).click();
  await page.getByRole('button', { name: 'Pausar' }).click();
  await page.getByRole('tab', { name: 'Canción' }).click();
  await sinDesborde(page);
});

test('grabar con el teclado y añadir al proyecto', async ({ page }) => {
  await crearProyecto(page);
  await page.getByRole('link', { name: 'Teclado' }).click();
  await expect(page).toHaveURL(/keyboard/);
  await hidratada(page);
  await page.getByRole('button', { name: 'Grabar' }).click();
  await expect(page.getByRole('button', { name: 'Detener grabación' })).toBeVisible();
  // La cuenta de entrada dura un compás.
  await page.waitForTimeout(3500);
  await page.keyboard.press('a', { delay: 300 });
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Detener grabación' }).click();
  await page.getByRole('button', { name: 'Añadir al proyecto' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: /pista|Teclado/i })).toHaveCount(1);
  await sinDesborde(page);
});
