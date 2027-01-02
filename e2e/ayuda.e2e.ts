import { crearProyecto, expect, sinDesborde, test } from './comunes';

test.use({ conAyuda: true });

test('la ayuda sale una vez en el Estudio y en el editor, y se puede reabrir', async ({ page }) => {
  await crearProyecto(page);
  const estudio = page.getByRole('dialog', { name: 'Cómo usar el Estudio' });
  await expect(estudio).toBeVisible();
  await sinDesborde(page);
  await page.screenshot({ path: `test-results/ayuda-${test.info().project.name}.png` });
  await estudio.getByRole('button', { name: 'Entendido' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Escribir teclado' })).toBeVisible();
  await expect(estudio).toBeHidden();

  await page.getByRole('button', { name: 'Escribir teclado' }).click();
  const editor = page.getByRole('dialog', { name: 'Editor de pista' });
  const ayuda = page.getByRole('dialog', { name: 'Cómo usar el editor' });
  await expect(ayuda).toBeVisible();
  // Escape cierra solo la ayuda.
  await page.keyboard.press('Escape');
  await expect(ayuda).toBeHidden();
  await expect(editor).toBeVisible();
  await editor.getByRole('button', { name: 'Ayuda' }).click();
  await expect(ayuda).toBeVisible();
  await sinDesborde(page);
});
