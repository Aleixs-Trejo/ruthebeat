import { expect, test as base, type Page } from '@playwright/test';

// Cualquier error de la página hace fallar la prueba, igual que un desborde horizontal.
export const test = base.extend<{ conAyuda: boolean }>({
  // La ayuda de primer uso taparía las demás pruebas.
  conAyuda: false,
  page: async ({ page, conAyuda }, usar) => {
    if (!conAyuda) await page.addInitScript(() => ['estudio', 'editor'].forEach(de => localStorage.setItem(`ruthebeat:ayuda:${de}`, '1')));
    const errores: string[] = [];
    page.on('pageerror', e => errores.push(e.message));
    await usar(page);
    expect(errores).toEqual([]);
  },
});

// Antes de esto, los clics caen en una página que todavía no responde.
export const hidratada = async (page: Page) => {
  await page.waitForLoadState('load');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
};

export const sinDesborde = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

export const crearProyecto = async (page: Page, nombre = 'Prueba') => {
  await page.goto('/studio/');
  await hidratada(page);
  await page.getByLabel('Nombre del proyecto nuevo').fill(nombre);
  await page.getByRole('button', { name: 'Crear', exact: true }).click();
  await expect(page.getByLabel('Nombre del proyecto', { exact: true })).toHaveValue(nombre);
};

export const abrirEditor = async (page: Page, tipo: 'teclado' | 'batería' = 'teclado') => {
  await page.getByRole('button', { name: `Escribir ${tipo}` }).click();
  return page.getByRole('dialog', { name: 'Editor de pista' });
};

export { expect };
