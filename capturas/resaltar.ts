import type { Locator, Page } from '@playwright/test';
import sharp from 'sharp';
import { GUIAS } from '../src/lib/ayuda';

const TEMAS = Object.values(GUIAS).flatMap(g => g.temas);
const MARGEN = 5;

// Recuadra lo que se explica, oscurece el resto y guarda el trozo de pantalla que lo rodea.
export const capturar = async (page: Page, proyecto: string, id: string, ...que: Locator[]) => {
  const tema = TEMAS.find(t => t.id === id);
  if (!tema) throw new Error(`Sin tema: ${id}`);
  if ('soloEscritorio' in tema && proyecto === 'movil') return;
  // La barra de desarrollo de Astro no es parte de la app.
  await page.addStyleTag({ content: 'astro-dev-toolbar{display:none!important}' });
  // Al centro: en el teléfono hay filas que se desplazan hacia los lados.
  await que[Math.floor(que.length / 2)]!.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
  await page.waitForTimeout(300);
  const vista = page.viewportSize()!;
  const cajas = [];
  for (const q of que) {
    const caja = await q.boundingBox();
    if (!caja) throw new Error(`Sin caja: ${id}`);
    const x = Math.max(2, caja.x - MARGEN);
    const y = Math.max(2, caja.y - MARGEN);
    const width = Math.min(vista.width - 2, caja.x + caja.width + MARGEN) - x;
    const height = Math.min(vista.height - 2, caja.y + caja.height + MARGEN) - y;
    if (width < 12 || height < 12) throw new Error(`Fuera de la pantalla: ${id}`);
    cajas.push({ x, y, width, height });
  }
  const x = Math.min(...cajas.map(c => c.x));
  const y = Math.min(...cajas.map(c => c.y));
  const marco = { x, y, width: Math.max(...cajas.map(c => c.x + c.width)) - x, height: Math.max(...cajas.map(c => c.y + c.height)) - y };
  // Como popover queda encima de las ventanas abiertas. Un hueco y un borde por elemento.
  await page.evaluate(cajas => {
    const m = document.createElement('div');
    m.id = 'resaltado';
    m.popover = 'manual';
    m.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;margin:0;padding:0;border:0;background:transparent;overflow:hidden;pointer-events:none';
    const ruta = ({ x, y, width: w, height: h }: (typeof cajas)[number]) => `M${x} ${y}h${w}v${h}h${-w}z`;
    const huecos = cajas.map(ruta).join('');
    const bordes = cajas.map(c => `<rect x="${c.x}" y="${c.y}" width="${c.width}" height="${c.height}" rx="9" fill="none" stroke="#ffd23f" stroke-width="3" style="filter:drop-shadow(0 0 5px #ffd23f)"/>`).join('');
    // Una máscara: con evenodd, dos cajas encimadas volverían a oscurecerse.
    m.innerHTML = `<svg width="100%" height="100%"><mask id="hueco"><rect width="100%" height="100%" fill="#fff"/><path d="${huecos}" fill="#000"/></mask><rect width="100%" height="100%" fill="#000" opacity=".55" mask="url(#hueco)"/>${bordes}</svg>`;
    document.body.append(m);
    m.showPopover();
  }, cajas);

  // Todo el ancho en el teléfono; en escritorio, un recorte que se lea dentro de la ayuda.
  const ancho = Math.min(vista.width, Math.max(proyecto === 'movil' ? vista.width : 860, marco.width + 80));
  const alto = Math.min(vista.height, Math.max(proyecto === 'movil' ? 420 : 484, marco.height + 100));
  const centrar = (desde: number, largo: number, recorte: number, total: number) => Math.round(Math.max(0, Math.min(total - recorte, desde + largo / 2 - recorte / 2)));
  const png = await page.screenshot({
    clip: { x: centrar(marco.x, marco.width, ancho, vista.width), y: centrar(marco.y, marco.height, alto, vista.height), width: ancho, height: alto },
  });
  await sharp(png).webp({ quality: 78 }).toFile(`public/ayuda/${id}-${proyecto}.webp`);
  await page.evaluate(() => document.getElementById('resaltado')?.remove());
};
