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

test('deshacer y rehacer en el Estudio: borrar, silenciar y duplicar', async ({ page }) => {
  await page.goto('/studio/');
  await hidratada(page);
  await page.getByRole('button', { name: 'Crear proyecto de ejemplo' }).click();
  const filas = page.getByRole('listitem');
  await expect(filas.first()).toBeVisible();
  const total = await filas.count();
  const nombre = () => filas.first().getByRole('textbox', { name: 'Nombre de la pista' }).inputValue();
  const primero = await nombre();
  const deshacer = page.getByRole('button', { name: 'Deshacer', exact: true });
  const rehacer = page.getByRole('button', { name: 'Rehacer' });
  await expect(deshacer).toBeDisabled();

  await filas.first().getByRole('button', { name: `Borrar ${primero}` }).click();
  await page.getByRole('button', { name: 'Borrar', exact: true }).last().click();
  await expect(filas).toHaveCount(total - 1);
  await deshacer.click();
  await expect(filas).toHaveCount(total);
  expect(await nombre()).toBe(primero);
  await rehacer.click();
  await expect(filas).toHaveCount(total - 1);
  await page.keyboard.press('Control+z');
  await expect(filas).toHaveCount(total);

  const silenciar = filas.first().getByRole('button', { name: 'Silenciar' });
  await silenciar.click();
  await expect(silenciar).toHaveAttribute('aria-pressed', 'true');
  await deshacer.click();
  await expect(silenciar).toHaveAttribute('aria-pressed', 'false');

  await filas.first().getByRole('button', { name: `Duplicar ${primero}` }).click();
  await expect(filas).toHaveCount(total + 1);
  await deshacer.click();
  await expect(filas).toHaveCount(total);
  // El audio repuesto sigue sonando tras recargar.
  await page.reload();
  await hidratada(page);
  await expect(filas).toHaveCount(total);
  await expect(page.getByRole('button', { name: 'Reproducir' })).toBeVisible();
  await sinDesborde(page);
});
