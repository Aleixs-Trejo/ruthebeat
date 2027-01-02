import { abrirEditor, crearProyecto, expect, sinDesborde, test } from './comunes';

test('escribir, deshacer y guardar una pista', async ({ page }) => {
  await crearProyecto(page);
  const editor = await abrirEditor(page);
  const casilla = editor.getByRole('button', { name: /compás 1, casilla 1$/ }).first();
  await casilla.click();
  await expect(casilla).toHaveAttribute('aria-pressed', 'true');
  await editor.getByRole('button', { name: 'Deshacer' }).click();
  await expect(casilla).toHaveAttribute('aria-pressed', 'false');
  await editor.getByRole('button', { name: 'Rehacer' }).click();
  await sinDesborde(page);
  await editor.getByRole('button', { name: 'Guardar' }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByRole('listitem').filter({ hasText: 'pista-01' })).toBeVisible();
  await sinDesborde(page);
});

test('compases: agregar, copiar y limpiar', async ({ page }) => {
  await crearProyecto(page);
  const editor = await abrirEditor(page, 'batería');
  await editor.getByRole('button', { name: /compás 1, casilla 1$/ }).first().click();
  await editor.getByRole('tab', { name: 'Compases' }).click();
  await editor.getByRole('button', { name: 'Compás', exact: true }).click();
  await expect(editor.getByRole('spinbutton', { name: 'Compases' })).toHaveValue('2');
  await editor.getByRole('button', { name: 'Limpiar' }).click();
  await page.getByRole('dialog', { name: 'Borrar notas' }).getByRole('button', { name: 'Limpiar' }).click();
  await expect(editor.locator('button[data-paso][aria-pressed="true"]')).toHaveCount(0);
  await sinDesborde(page);
});

test('pedal por tramos y duración de la selección', async ({ page }) => {
  await crearProyecto(page);
  const editor = await abrirEditor(page);
  const franja = editor.getByRole('group', { name: /^Pedal:/ });
  const caja = (await franja.boundingBox())!;
  await page.mouse.move(caja.x + 5, caja.y + caja.height / 2);
  await page.mouse.down();
  await page.mouse.move(caja.x + 70, caja.y + caja.height / 2, { steps: 5 });
  await page.mouse.up();
  const tramo = franja.getByRole('button');
  await expect(tramo).toHaveCount(1);
  await page.screenshot({ path: `test-results/pedal-${test.info().project.name}.png` });
  await tramo.click();
  await expect(tramo).toHaveCount(0);

  await editor.getByRole('button', { name: /compás 1, casilla 1$/ }).first().click();
  await editor.getByRole('button', { name: 'Seleccionar' }).click();
  await page.keyboard.press('Control+a');
  await editor.getByRole('button', { name: 'Más largo' }).click();
  await expect(editor.locator('button[data-paso][aria-pressed="true"]')).toHaveCount(2);
  await editor.getByRole('button', { name: 'Más corto' }).click();
  await expect(editor.locator('button[data-paso][aria-pressed="true"]')).toHaveCount(1);
  await sinDesborde(page);
});
