import { mkdirSync } from 'node:fs';
import { abrirEditor, crearProyecto, expect, hidratada, test } from '../e2e/comunes';
import { capturar } from './resaltar';

mkdirSync('public/ayuda', { recursive: true });

test('teclado', async ({ page }) => {
  const p = test.info().project.name;
  await page.goto('/keyboard/');
  await hidratada(page);
  const captura = (id: string, ...que: Parameters<typeof capturar>[3][]) => capturar(page, p, `teclado-${id}`, ...que);
  const boton = (name: string) => page.getByRole('button', { name, exact: true });
  await page.waitForTimeout(1500);
  await captura('teclas', page.locator('main section').last());
  await captura('mapa', page.locator('main section').last().locator('> div').first());
  await captura('instrumento', page.getByLabel('Instrumento'));
  await captura('sustain', boton('Sustain'));
  await captura('midi', boton('Conectar teclado MIDI'));
  if (p === 'escritorio') await captura('dobles', boton('Usar dos teclados').or(boton('Usar un teclado')));
  await captura('volumen', page.getByRole('group', { name: 'Sonido' }).locator('> *').last());
  await captura('grabar', boton('Grabar'));
  await boton('Efectos').click();
  await captura('efectos', page.getByRole('dialog', { name: 'Efectos' }).locator('section').first());
  await page.keyboard.press('Escape');
  await boton('Pista base').click();
  await captura('pista', page.getByRole('dialog', { name: 'Pista base' }));
  await page.keyboard.press('Escape');
  await boton('Grabar').click();
  // Primero va la cuenta de entrada.
  await page.waitForTimeout(4000);
  await page.keyboard.press('a');
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Detener grabación' }).click();
  await captura('guardar', page.getByRole('dialog', { name: 'Guardar grabación' }));
});

test('batería', async ({ page }) => {
  const p = test.info().project.name;
  await page.goto('/drums/');
  await hidratada(page);
  const captura = (id: string, ...que: Parameters<typeof capturar>[3][]) => capturar(page, p, `bateria-${id}`, ...que);
  const verPads = page.getByRole('button', { name: 'Ver pads' });
  const verBateria = page.getByRole('button', { name: 'Ver batería' });
  // En vertical abre en pads: primero el dibujo.
  await expect(verPads.or(verBateria)).toBeVisible();
  if (await verBateria.isVisible()) await verBateria.click();
  await page.waitForTimeout(1500);
  await captura('piezas', page.locator('main svg[viewBox]').last());
  await captura('kit', page.getByLabel('Kit de batería'));
  await captura('comun', page.locator('header').first());
  await verPads.click();
  await captura('pads', verBateria);
  await page.getByRole('button', { name: 'Configurar teclas' }).click();
  await captura('teclas', page.getByRole('dialog', { name: 'Configurar teclas' }));
});

test('afinador', async ({ page }) => {
  const p = test.info().project.name;
  await page.goto('/tuner/');
  await hidratada(page);
  await capturar(page, p, 'afinador-microfono', page.getByRole('button', { name: 'Usar micrófono' }));
  await page.getByRole('button', { name: 'Usar micrófono' }).click();
  await page.waitForTimeout(2000);
  await capturar(page, p, 'afinador-lectura', page.getByLabel('Nota', { exact: true }), page.getByText(/Hz|Toca una sola/));
});

test('estudio y práctica', async ({ page }) => {
  const p = test.info().project.name;
  await page.goto('/studio/');
  await hidratada(page);
  const captura = (id: string, ...que: Parameters<typeof capturar>[3][]) => capturar(page, p, id, ...que);
  const boton = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const ejemplo = boton('Crear proyecto de ejemplo');
  await captura('estudio-crear', page.locator('form').first(), ejemplo);
  await ejemplo.click();
  await expect(page.getByRole('listitem').first()).toBeVisible();
  const proyecto = page.url();
  await page.goto('/studio/');
  await hidratada(page);
  await captura('estudio-respaldo', boton('Abrir archivo'), boton('Respaldar todo'));
  await page.goto(proyecto);
  await hidratada(page);
  await expect(page.getByRole('listitem').first()).toBeVisible();
  await expect(boton('Reproducir')).toBeVisible();

  const pista = page.getByRole('listitem').first();
  await captura('estudio-ritmo', page.getByLabel('Nombre del proyecto', { exact: true }), page.getByLabel('BPM'), page.getByRole('combobox', { name: /^Compás/ }).first(), boton('Cambiar compases'), page.getByLabel('Swing'));
  await captura('estudio-reproducir', boton('Reproducir').locator('..'));
  await captura('estudio-general', page.getByRole('tabpanel').or(page.locator('fieldset')).first().getByText('General', { exact: false }).first().locator('..'));
  await captura('estudio-deshacer', boton('Deshacer'), boton('Rehacer'));
  const nuevas = page.getByRole('group', { name: 'Nueva pista' });
  await captura('estudio-nuevas', nuevas.getByRole('link').first(), nuevas.getByRole('link').nth(1), boton('Micrófono'), boton('Archivo'));
  await captura('estudio-escribir', boton('Escribir batería'), boton('Escribir teclado'));
  await captura('estudio-exportar', page.getByRole('group', { name: 'Exportar' }));
  await captura('estudio-pista', pista.getByLabel('Nombre de la pista'), pista.getByRole('button', { name: 'Silenciar' }), pista.getByRole('button', { name: 'Solo esta pista' }), pista.getByRole('button', { name: /^Borrar/ }));
  await captura('estudio-orden', pista.getByRole('button', { name: /^Subir/ }), pista.getByRole('button', { name: /^Bajar/ }), pista.getByRole('button', { name: /^Duplicar/ }));
  const controles = pista.getByRole('button', { name: 'Controles' });
  if (await controles.isVisible()) await controles.click();
  await captura('practica-abrir', pista.getByRole('button', { name: 'Practicar' }));
  await captura('estudio-mezcla', pista.getByText('Volumen').first().locator('..'), pista.getByText('Paneo').first().locator('..'), pista.getByText('Entrada').first().locator('..'));
  await captura('estudio-sonido', pista.getByLabel(/^(Kit|Instrumento)$/), pista.getByRole('button', { name: 'Editar notas' }));
  await pista.getByRole('button', { name: /^Automati/ }).click();
  const automatizar = page.getByRole('dialog', { name: /^Automatizar/ });
  await automatizar.getByRole('button', { name: 'Agregar punto' }).click();
  await automatizar.getByRole('button', { name: 'Agregar punto' }).click();
  await captura('estudio-automatizar', automatizar);
  await automatizar.getByRole('button', { name: 'Cancelar' }).click();

  await pista.getByRole('button', { name: 'Practicar' }).click();
  const practica = page.getByRole('dialog', { name: /^Practicar/ });
  await page.waitForTimeout(600);
  await captura('practica-ajustes', practica.getByRole('button', { name: 'Empezar' }).locator('..'));
  await practica.getByRole('button', { name: 'Empezar' }).click();
  await expect(practica.getByText(/^Empieza en/)).toBeVisible();
  await expect(practica.getByText(/^Empieza en/)).toBeHidden();
  await page.keyboard.press('Space');
  await page.keyboard.press('d');
  await page.waitForTimeout(700);
  const pads = practica.getByRole('button', { name: /^(Hi-hat|Caja|Bombo)/ });
  await captura('practica-jugar', ...(await pads.all()));
  await captura('practica-bombo', practica.getByRole('button', { name: 'Bombo' }));
  await captura('practica-marcador', practica.getByText('Combo').locator('..'), practica.getByText('Puntos').locator('..'));
  await page.keyboard.press('Escape');
  await captura('practica-pausa', practica.getByRole('button', { name: 'Continuar' }), practica.getByText('En pausa').locator('..'));
  await page.keyboard.press('Escape');
  await expect(practica.getByText(/Falladas: \d/)).toBeVisible({ timeout: 60_000 });
  await captura('practica-resultado', practica.getByRole('status'));
  await practica.getByRole('button', { name: 'Salir' }).click();

  await page.getByRole('tab', { name: 'Canción' }).click();
  const cancion = page.getByRole('group', { name: 'Canción' });
  await captura('estudio-cancion', cancion);
  await boton('Sección').click();
  const regla = page.getByRole('slider', { name: /^Ir a un/ });
  const caja = (await regla.boundingBox())!;
  await page.mouse.move(caja.x + 40, caja.y + 10);
  await page.mouse.down();
  await page.mouse.move(caja.x + 90, caja.y + 10, { steps: 5 });
  await page.mouse.up();
  await page.getByLabel('Nombre de la sección').fill('Coro');
  await captura('estudio-seccion', boton('Sección'), page.getByLabel('Nombre de la sección'), boton('Nombrar'), regla);
});

test('editor', async ({ page }) => {
  const p = test.info().project.name;
  await crearProyecto(page, 'Mi canción');
  const captura = (id: string, ...que: Parameters<typeof capturar>[3][]) => capturar(page, p, `editor-${id}`, ...que);
  let editor = await abrirEditor(page, 'batería');
  const boton = (name: string | RegExp) => editor.getByRole('button', { name, exact: typeof name === 'string' });
  const pestana = (name: string) => editor.getByRole('tab', { name }).click();
  await pestana('Compases');
  await captura('patron', editor.getByLabel('Patrón de partida'));
  await editor.getByLabel('Patrón de partida').selectOption({ index: 1 });
  await captura('compases', editor.getByRole('spinbutton', { name: 'Compases' }), boton('Compás'));
  await captura('repetir', boton('Repetir'), boton('Limpiar'));
  await captura('tresillos', editor.getByRole('group', { name: 'Qué hace la regla' }));
  await pestana('Sonido');
  await captura('sonido', editor.getByLabel('Kit'), boton('Efectos'));
  await pestana('Notas');
  await captura('cuadricula', editor.getByRole('button', { name: /compás 1, casilla 1$/ }).first(), editor.getByRole('button', { name: /compás 1, casilla 4$/ }).nth(3));
  await captura('escuchar', boton(/^Escuchar/), boton('Metrónomo'));
  await captura('vista', p === 'movil' ? boton(/Cambiar vista$/) : editor.getByRole('group', { name: 'Vista al escuchar' }));
  await captura('regla', editor.getByRole('slider').first());
  await captura('guardar', boton('Cancelar'), boton('Guardar'));
  await captura('deshacer', boton('Deshacer'), boton('Rehacer'));
  await captura('fuerza', editor.getByRole('group', { name: 'Fuerza' }));
  await boton('Redoble').scrollIntoViewIfNeeded();
  await captura('redoble', boton('Flame'), boton('Redoble'));
  await captura('humanizar', boton('Humanizar'));
  await captura('zoom', boton('Alejar la cuadrícula'), boton('Acercar la cuadrícula'));
  await boton('Seleccionar').click();
  await captura('seleccion', boton('Seleccionar'), boton('Copiar'));
  await boton('Seleccionar').click();
  if (p === 'escritorio') {
    await page.keyboard.press('?');
    await captura('atajos', page.locator('[popover]:popover-open'));
    await page.keyboard.press('Escape');
  }
  await boton('Cancelar').click();
  await page.getByRole('button', { name: 'Descartar' }).click();
  await expect(editor).toBeHidden();

  editor = await abrirEditor(page);
  await captura('octavas', boton('Bajar octava'), boton('Subir octava'), boton('2 octavas'));
  await captura('escalas', editor.getByLabel('Escala'), editor.getByLabel('Acorde'));
  await boton('Pedal').click();
  await captura('pedal', editor.getByRole('group', { name: /^Pedal:/ }));
});
