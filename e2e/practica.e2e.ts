import { abrirEditor, crearProyecto, expect, hidratada, sinDesborde, test } from './comunes';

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

test('las teclas responden justo después de «Empezar» y de «Otra vez»', async ({ page }) => {
  await crearProyecto(page);
  const editor = await abrirEditor(page, 'batería');
  await editor.getByRole('button', { name: /^Crash, compás 1, casilla 1$/ }).click();
  // Una nota al final: si la canción durara 1 s, la tecla podría llegar cuando ya terminó.
  await editor.getByRole('button', { name: /^Crash, compás 1, casilla 13$/ }).click();
  await editor.getByRole('button', { name: 'Guardar' }).click();
  const controles = page.getByRole('button', { name: 'Controles' });
  await expect(page.getByRole('listitem')).toHaveCount(1);
  if (await controles.isVisible()) await controles.click();
  await page.getByRole('button', { name: 'Practicar' }).click();
  const ventana = page.getByRole('dialog', { name: /^Practicar/ });
  for (const boton of ['Empezar', 'Otra vez']) {
    await ventana.getByRole('button', { name: boton }).click();
    await expect(ventana.getByText(/^Empieza en/)).toBeVisible();
    await expect(ventana.getByText(/^Empieza en/)).toBeHidden({ timeout: 10_000 });
    await page.keyboard.press('r');
    await expect(ventana.getByText(/A tiempo: [1-9]|Temprano: [1-9]|Tarde: [1-9]|De más: [1-9]/)).toBeVisible();
  }
});

test('el escenario se ajusta al girar y respeta «reducir movimiento»', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await crearProyecto(page);
  const editor = await abrirEditor(page, 'batería');
  await editor.getByRole('button', { name: /^Crash, compás 1, casilla 1$/ }).click();
  await editor.getByRole('button', { name: 'Guardar' }).click();
  const controles = page.getByRole('button', { name: 'Controles' });
  await expect(page.getByRole('listitem')).toHaveCount(1);
  if (await controles.isVisible()) await controles.click();
  await page.getByRole('button', { name: 'Practicar' }).click();
  const ventana = page.getByRole('dialog', { name: /^Practicar/ });
  await ventana.getByRole('button', { name: 'Empezar' }).click();
  await expect(ventana.getByText('Combo')).toBeVisible();
  await page.setViewportSize({ width: 812, height: 375 });
  await expect(ventana.locator('canvas')).toHaveJSProperty('clientWidth', 812);
  await expect(ventana.getByRole('button', { name: 'Crash' })).toBeInViewport();
  await sinDesborde(page);
  await ventana.getByRole('button', { name: 'Salir' }).click();
  await expect(ventana.locator('canvas')).toHaveCount(0);
});

test('Esc pausa, se puede seguir y el bombo tiene su barra', async ({ page }) => {
  await crearProyecto(page);
  const editor = await abrirEditor(page, 'batería');
  await editor.getByRole('button', { name: /^Bombo, compás 1, casilla 1$/ }).click();
  await editor.getByRole('button', { name: /^Caja, compás 1, casilla 3$/ }).click();
  await editor.getByRole('button', { name: 'Guardar' }).click();
  const controles = page.getByRole('button', { name: 'Controles' });
  await expect(page.getByRole('listitem')).toHaveCount(1);
  if (await controles.isVisible()) await controles.click();
  await page.getByRole('button', { name: 'Practicar' }).click();
  const ventana = page.getByRole('dialog', { name: /^Practicar/ });
  await ventana.getByRole('button', { name: 'Empezar' }).click();
  const ancho = async (nombre: string) => (await ventana.getByRole('button', { name: nombre }).boundingBox())!.width;
  expect(await ancho('Bombo')).toBeGreaterThan(await ancho('Caja') * 0.99);
  await page.keyboard.press('Escape');
  await expect(ventana.getByText('En pausa')).toBeVisible();
  // En pausa no corre el tiempo: nada se da por fallado ni termina.
  await page.waitForTimeout(6000);
  await expect(ventana.getByText('En pausa')).toBeVisible();
  await expect(ventana.getByText('Fallada')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(ventana.getByText(/^Empieza en/)).toBeVisible();
  await expect(ventana.getByText(/Falladas: 2/)).toBeVisible({ timeout: 30_000 });
  // Fuera de la partida, Esc cierra como siempre.
  await page.keyboard.press('Escape');
  await expect(ventana).toBeHidden();
});
