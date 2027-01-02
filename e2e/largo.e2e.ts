import { abrirEditor, crearProyecto, expect, sinDesborde, test } from './comunes';

for (const compases of [64, 128, 256]) {
  test(`editor con ${compases} compases`, async ({ page }) => {
    await crearProyecto(page);
    // A 120 BPM, 256 compases pasan de los 8 minutos que admite una pista.
    const bpm = page.getByRole('spinbutton', { name: 'BPM' });
    await bpm.fill('140');
    await bpm.press('Enter');
    await expect(bpm).toHaveValue('140');
    const editor = await abrirEditor(page, 'batería');
    await editor.getByRole('tab', { name: 'Compases' }).click();
    const campo = editor.getByRole('spinbutton', { name: 'Compases' });
    await campo.fill(String(compases));
    await campo.press('Enter');
    const inicio = Date.now();
    const casillas = editor.locator('button[data-paso]');
    // Con notas en todos los compases, que es como pesa de verdad.
    await editor.getByRole('combobox', { name: 'Patrón de partida' }).selectOption({ label: 'Rock' });
    await expect(campo).toHaveValue(String(compases));
    // Solo lo que se ve: la pista entera serían decenas de miles de botones.
    await expect.poll(() => casillas.count()).toBeLessThan(6000);
    await casillas.first().focus();
    await page.keyboard.press('End');
    const ultima = editor.locator(`button[data-paso="${compases * 48 - 3}"]`).first();
    await expect(ultima).toBeFocused();
    const antes = await ultima.getAttribute('aria-pressed');
    const clic = Date.now();
    await ultima.click();
    await expect(ultima).not.toHaveAttribute('aria-pressed', antes!);
    console.log(`${compases} compases: un clic en ${Date.now() - clic} ms`);
    console.log(`${compases} compases: ${await casillas.count()} botones, ${Date.now() - inicio} ms`);
    await sinDesborde(page);
    await editor.getByRole('button', { name: 'Guardar' }).click();
    const guardado = Date.now();
    await expect(editor).toBeHidden({ timeout: 60_000 });
    console.log(`${compases} compases: guardado en ${Date.now() - guardado} ms`);
    await page.getByRole('tab', { name: 'Canción' }).click();
    await sinDesborde(page);
  });
}
