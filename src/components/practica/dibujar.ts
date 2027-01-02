import { bordesDeCarril, escala, punto, type Escena } from '../../lib/escena';
import type { Objetivo } from '../../lib/practica';
import { BOMBO, claro, colorDe, hondo } from './colores';

// Segundos que se ven venir.
const VISTA = 2;
const CHISPAS_MAXIMAS = 240;
// La pista sigue más allá del fondo y se desvanece ahí, sin borde.
const FINAL = 1.4;

export interface Cuadro {
  // Segundos de la partida; null si no se está jugando.
  t: number | null;
  carriles: number;
  // Su índice entre los carriles, o -1: no ocupa carril, cruza la pista.
  bombo: number;
  objetivos: Objetivo[];
  // Segundos de un tiempo; sin BPM, medio segundo.
  pulso: number;
  // De 0 a 1.
  avance: number;
}

interface Chispa {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  desde: number;
}

interface Estrella {
  angulo: number;
  radio: number;
  rapidez: number;
}

const lienzo = (ancho: number, alto: number, densidad: number) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(ancho * densidad));
  c.height = Math.max(1, Math.round(alto * densidad));
  const x = c.getContext('2d')!;
  x.scale(densidad, densidad);
  return [c, x] as const;
};

// Un resplandor pintado una sola vez: shadowBlur en cada cuadro traba el teléfono.
const halo = (color: string) => {
  const [c, x] = lienzo(64, 64, 1);
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `${color}ff`);
  g.addColorStop(0.4, `${color}66`);
  g.addColorStop(1, `${color}00`);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return c;
};

// Trozo de pista entre dos bordes y dos profundidades.
const trazar = (x: CanvasRenderingContext2D, e: Escena, u1: number, u2: number, z1: number, z2: number) => {
  const a = punto(e, u1, z1);
  const b = punto(e, u2, z1);
  const c = punto(e, u2, z2);
  const d = punto(e, u1, z2);
  x.beginPath();
  x.moveTo(a.x, a.y);
  x.lineTo(b.x, b.y);
  x.lineTo(c.x, c.y);
  x.lineTo(d.x, d.y);
  x.closePath();
};

const linea = (x: CanvasRenderingContext2D, e: Escena, u1: number, z1: number, u2: number, z2: number) => {
  const a = punto(e, u1, z1);
  const b = punto(e, u2, z2);
  x.beginPath();
  x.moveTo(a.x, a.y);
  x.lineTo(b.x, b.y);
  x.stroke();
};

// De transparente en el fondo a opaco cerca.
const desvanecer = (x: CanvasRenderingContext2D, e: Escena, paradas: [number, string][]) => {
  const g = x.createLinearGradient(0, punto(e, 0, FINAL).y, 0, e.toque);
  for (const [en, color] of paradas) g.addColorStop(en, color);
  return g;
};

// Lo que no se mueve: cielo, pista y bordes.
const pintarFondo = (ancho: number, alto: number, densidad: number, e: Escena, colores: string[]) => {
  const [c, x] = lienzo(ancho, alto, densidad);
  const fuga = punto(e, 0, 1);
  const cielo = x.createLinearGradient(0, 0, ancho, alto);
  cielo.addColorStop(0, '#231a6b');
  cielo.addColorStop(0.45, '#0b0722');
  cielo.addColorStop(0.75, '#1f0833');
  cielo.addColorStop(1, '#55103f');
  x.fillStyle = cielo;
  x.fillRect(0, 0, ancho, alto);

  const luces = [[0.06, 0.35, '#22d3ff'], [0.95, 0.5, '#ff3d81'], [0.5, fuga.y / alto, '#b45cff'], [0.25, 0.95, '#3d7bff'], [0.8, 0.08, '#ff8a1f']] as const;
  for (const [px, py, color] of luces) {
    const g = x.createRadialGradient(px * ancho, py * alto, 0, px * ancho, py * alto, Math.max(ancho, alto) * 0.42);
    g.addColorStop(0, `${color}55`);
    g.addColorStop(0.5, `${color}18`);
    g.addColorStop(1, `${color}00`);
    x.fillStyle = g;
    x.fillRect(0, 0, ancho, alto);
  }
  // Puntos fijos: salen siempre igual.
  x.fillStyle = '#ffffff';
  for (let i = 0; i < 90; i++) {
    x.globalAlpha = 0.15 + ((i * 37) % 50) / 100;
    x.fillRect((i * 389) % ancho, (i * 211) % alto, 1.5, 1.5);
  }
  x.globalAlpha = 1;

  x.fillStyle = desvanecer(x, e, [[0, '#05030f00'], [0.25, '#05030fcc'], [0.7, '#0d0926f2'], [1, '#1c1148f2']]);
  trazar(x, e, -1, 1, -0.2, FINAL);
  x.fill();
  // Un reflejo de cada color sobre su carril.
  colores.forEach((color, i) => {
    const [u1, u2] = bordesDeCarril(i, colores.length);
    x.fillStyle = desvanecer(x, e, [[0, `${color}00`], [0.55, `${color}08`], [1, `${color}33`]]);
    trazar(x, e, u1 + 0.01, u2 - 0.01, -0.2, FINAL);
    x.fill();
  });

  x.lineWidth = 1;
  x.strokeStyle = desvanecer(x, e, [[0, '#ffffff00'], [0.35, '#ffffff1f'], [1, '#ffffff3d']]);
  for (let i = 1; i < colores.length; i++) linea(x, e, bordesDeCarril(i, colores.length)[0], -0.2, bordesDeCarril(i, colores.length)[0], FINAL);
  x.lineCap = 'butt';
  for (const [u, color] of [[-1, '#22d3ff'], [1, '#ff3d81']] as const) {
    for (const [grosor, alfa] of [[20, '1f'], [9, '55'], [3, 'ff'], [1, 'ff']] as const) {
      const tono = grosor === 1 ? '#ffffff' : color;
      x.lineWidth = grosor;
      x.strokeStyle = desvanecer(x, e, [[0, `${tono}00`], [0.3, `#b45cff${alfa}`], [1, `${tono}${alfa}`]]);
      linea(x, e, u * 1.02, -0.2, u * 1.02, FINAL);
    }
  }
  return c;
};

export const crearPintor = (quieto: boolean) => {
  let ancho = 0;
  let alto = 0;
  let densidad = 1;
  let escena: Escena;
  let fondo: HTMLCanvasElement | null = null;
  let carrilesDelFondo = '';
  let golpeBombo = -1;
  const halos = new Map<string, HTMLCanvasElement>();
  const haloDe = (color: string) => halos.get(color) ?? halos.set(color, halo(color)).get(color)!;
  const estrellas: Estrella[] = Array.from({ length: quieto ? 0 : 70 }, (_, i) => ({ angulo: i * 2.4, radio: (i * 0.137) % 1, rapidez: 0.12 + ((i * 53) % 100) / 400 }));
  let chispas: Chispa[] = [];
  const pulsados: number[] = [];
  let sacudida = -1;
  let antes = 0;

  const medir = (a: number, h: number, d: number, e: Escena) => {
    [ancho, alto, densidad, escena] = [a, h, d, e];
    fondo = null;
  };

  // Posición en pantalla de cada carril: el bombo no ocupa ninguna.
  const orden = (carriles: number, bombo: number) => Array.from({ length: carriles }, (_, i) => i).filter(i => i !== bombo);

  const estallar = (x: number, y: number, color: string, ahora: number, cuantas: number) => {
    for (let i = 0; i < cuantas; i++) {
      const angulo = -Math.PI * Math.random();
      const fuerza = 120 + Math.random() * 380;
      chispas.push({ x, y, vx: Math.cos(angulo) * fuerza, vy: Math.sin(angulo) * fuerza, color, desde: ahora });
    }
    chispas = chispas.slice(-CHISPAS_MAXIMAS);
  };

  // El carril se enciende; si hubo acierto, estalla.
  const golpear = (carril: number, carriles: number, bombo: number, ahora: number, acierto: boolean) => {
    if (carril === bombo) golpeBombo = ahora;
    else pulsados[carril] = ahora;
    if (!acierto || quieto || !escena) return;
    if (carril === bombo) {
      for (let u = -0.9; u <= 0.9; u += 0.3) estallar(punto(escena, u, 0).x, escena.toque, BOMBO, ahora, 6);
      return;
    }
    const lugares = orden(carriles, bombo);
    const [u1, u2] = bordesDeCarril(lugares.indexOf(carril), lugares.length);
    const { x, y } = punto(escena, (u1 + u2) / 2, 0);
    estallar(x, y, colorDe(carril), ahora, 18);
  };

  const fallar = (ahora: number) => {
    if (!quieto) sacudida = ahora;
  };

  // Gema con canto y cara iluminada.
  const nota = (x: CanvasRenderingContext2D, u1: number, u2: number, z: number, color: string) => {
    const margen = (u2 - u1) * 0.07;
    const centro = punto(escena, (u1 + u2) / 2, z);
    const medio = ((u2 - u1) / 2) * escena.mitad * centro.s;
    x.globalCompositeOperation = 'lighter';
    x.drawImage(haloDe(color), centro.x - medio * 1.5, centro.y - 34 * centro.s, medio * 3, 68 * centro.s);
    x.globalCompositeOperation = 'source-over';

    const alto = 9 * centro.s;
    x.fillStyle = hondo(color);
    x.save();
    x.translate(0, alto);
    trazar(x, escena, u1 + margen, u2 - margen, z - 0.012, z + 0.024);
    x.fill();
    x.restore();

    const arriba = punto(escena, 0, z + 0.024).y;
    const abajo = punto(escena, 0, z - 0.012).y;
    const cara = x.createLinearGradient(0, arriba, 0, abajo);
    cara.addColorStop(0, claro(color));
    cara.addColorStop(0.35, color);
    cara.addColorStop(1, hondo(color));
    x.fillStyle = cara;
    trazar(x, escena, u1 + margen, u2 - margen, z - 0.012, z + 0.024);
    x.fill();
    x.lineWidth = 1.5 * centro.s;
    x.strokeStyle = claro(color);
    x.stroke();
    x.fillStyle = '#ffffffcc';
    trazar(x, escena, u1 + margen * 2.5, u2 - margen * 2.5, z + 0.006, z + 0.013);
    x.fill();
  };

  // Una barra de borde a borde: es lo más grave de la batería.
  const barra = (x: CanvasRenderingContext2D, z: number, color: string) => {
    const { y, s } = punto(escena, 0, z);
    const medio = escena.mitad * s;
    x.globalCompositeOperation = 'lighter';
    x.drawImage(haloDe(color), escena.centro - medio * 1.35, y - 26 * s, medio * 2.7, 52 * s);
    x.globalCompositeOperation = 'source-over';
    const lado = x.createLinearGradient(escena.centro - medio, 0, escena.centro + medio, 0);
    lado.addColorStop(0, hondo(color));
    lado.addColorStop(0.5, claro(color));
    lado.addColorStop(1, hondo(color));
    x.fillStyle = lado;
    trazar(x, escena, -1, 1, z - 0.012, z + 0.015);
    x.fill();
    x.lineWidth = 1.5 * s;
    x.strokeStyle = color;
    x.stroke();
  };

  const dibujar = (x: CanvasRenderingContext2D, cuadro: Cuadro, ahora: number) => {
    const { carriles, bombo, objetivos, t, pulso, avance } = cuadro;
    if (!escena || !ancho) return;
    const lugares = orden(carriles, bombo);
    const n = lugares.length;
    if (!fondo || carrilesDelFondo !== `${carriles}/${bombo}`) {
      fondo = pintarFondo(ancho, alto, densidad, escena, lugares.map(colorDe));
      carrilesDelFondo = `${carriles}/${bombo}`;
    }
    const paso = Math.min(0.05, antes ? ahora - antes : 0);
    antes = ahora;
    const reloj = quieto ? 0 : t ?? ahora;
    // 1 en cada tiempo y cae hasta el siguiente.
    const latido = quieto ? 0 : (1 - (((reloj / pulso) % 1) + 1) % 1) ** 3;

    x.setTransform(1, 0, 0, 1, 0, 0);
    const temblor = Math.max(0, 1 - (ahora - sacudida) / 0.18) * 6;
    x.drawImage(fondo, Math.sin(ahora * 90) * temblor * densidad, 0);
    x.setTransform(densidad, 0, 0, densidad, Math.sin(ahora * 90) * temblor * densidad, 0);

    const fuga = punto(escena, 0, 1);
    x.globalCompositeOperation = 'lighter';
    // Anillos que salen del fondo al compás.
    x.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const fase = (((reloj / (pulso * 4) + i / 6) % 1) + 1) % 1;
      x.strokeStyle = `rgba(150, 120, 255, ${(1 - fase) * 0.28 + latido * 0.08})`;
      x.beginPath();
      x.ellipse(fuga.x, fuga.y, 20 + fase * fase * ancho * 0.8, 14 + fase * fase * alto * 0.6, 0, 0, Math.PI * 2);
      x.stroke();
    }
    // Estelas.
    const lejos = Math.hypot(ancho, alto) * 0.7;
    for (const e of estrellas) {
      e.radio = (e.radio + e.rapidez * paso) % 1;
      const r1 = e.radio * e.radio * lejos;
      const r2 = r1 + 4 + e.radio * 60;
      x.strokeStyle = `rgba(190, 225, 255, ${e.radio * 0.5})`;
      x.beginPath();
      x.moveTo(fuga.x + Math.cos(e.angulo) * r1, fuga.y + Math.sin(e.angulo) * r1);
      x.lineTo(fuga.x + Math.cos(e.angulo) * r2, fuga.y + Math.sin(e.angulo) * r2);
      x.stroke();
    }
    x.globalCompositeOperation = 'source-over';

    // Una raya por tiempo.
    x.lineWidth = 1;
    for (let i = Math.ceil(reloj / pulso); i * pulso - reloj < VISTA * 1.1; i++) {
      const z = (i * pulso - reloj) / VISTA;
      x.strokeStyle = `rgba(255, 255, 255, ${(i % 4 ? 0.1 : 0.3) * Math.min(1, (1.1 - z) * 2.5)})`;
      linea(x, escena, -1, z, 1, z);
    }

    // Carril encendido al pulsar; con el bombo, toda la pista.
    const encender = (u1: number, u2: number, color: string, brillo: number) => {
      if (brillo <= 0) return;
      const g = x.createLinearGradient(0, escena.toque, 0, punto(escena, 0, 0.6).y);
      g.addColorStop(0, `${color}b3`);
      g.addColorStop(1, `${color}00`);
      x.globalAlpha = Math.min(1, brillo);
      x.fillStyle = g;
      trazar(x, escena, u1, u2, -0.05, 0.6);
      x.fill();
      x.globalAlpha = 1;
    };
    lugares.forEach((i, k) => encender(...bordesDeCarril(k, n), colorDe(i), 1 - (ahora - (pulsados[i] ?? -1)) / 0.22));
    encender(-1, 1, BOMBO, (1 - (ahora - golpeBombo) / 0.18) * 0.6);

    // De atrás hacia adelante; las barras del bombo, debajo del resto.
    if (t !== null) {
      for (const barras of [true, false]) {
        for (let i = objetivos.length - 1; i >= 0; i--) {
          const o = objetivos[i]!;
          const z = (o.en - t) / VISTA;
          if ((o.carril === bombo) !== barras || z >= 1.1 || o.en - t <= -0.18 || (o.estado && o.estado !== 'fallado')) continue;
          x.globalAlpha = o.estado ? 0.35 : Math.min(1, (1.1 - z) / 0.35);
          const color = o.estado ? '#6b6488' : barras ? BOMBO : colorDe(o.carril);
          if (barras) barra(x, z, color);
          else nota(x, ...bordesDeCarril(lugares.indexOf(o.carril), n), z, color);
          x.globalAlpha = 1;
        }
      }
    }

    // Línea de toque.
    const blanco = 0.65 + latido * 0.35;
    lugares.forEach((i, k) => {
      const color = colorDe(i);
      const [u1, u2] = bordesDeCarril(k, n);
      const g = x.createLinearGradient(0, punto(escena, 0, 0.018).y, 0, punto(escena, 0, -0.018).y);
      g.addColorStop(0, `${hondo(color)}cc`);
      g.addColorStop(0.5, `${color}99`);
      g.addColorStop(1, `${hondo(color)}cc`);
      x.fillStyle = g;
      trazar(x, escena, u1 + 0.012, u2 - 0.012, -0.016, 0.016);
      x.fill();
      x.lineWidth = 2.5;
      x.strokeStyle = claro(color);
      x.stroke();
    });
    x.lineWidth = 2 + latido * 3;
    x.strokeStyle = `rgba(255, 255, 255, ${blanco})`;
    linea(x, escena, -1, 0, 1, 0);

    x.globalCompositeOperation = 'lighter';
    chispas = chispas.filter(c => ahora - c.desde < 0.5);
    for (const c of chispas) {
      const edad = ahora - c.desde;
      const lado = 34 * (1 - edad * 2);
      x.drawImage(haloDe(c.color), c.x + c.vx * edad - lado / 2, c.y + c.vy * edad + 600 * edad * edad - lado / 2, lado, lado);
    }
    // Destello del estallido, sobre la línea.
    const destello = (u1: number, u2: number, color: string, brillo: number) => {
      if (brillo <= 0) return;
      const { x: px, y } = punto(escena, (u1 + u2) / 2, 0);
      const medio = ((u2 - u1) / 2) * escena.mitad * escala(0);
      x.globalAlpha = Math.min(1, brillo);
      x.drawImage(haloDe(color), px - medio * 1.4, y - 45, medio * 2.8, 90);
      x.globalAlpha = 1;
    };
    lugares.forEach((i, k) => destello(...bordesDeCarril(k, n), colorDe(i), 1 - (ahora - (pulsados[i] ?? -1)) / 0.15));
    destello(-1, 1, BOMBO, 1 - (ahora - golpeBombo) / 0.15);
    x.globalCompositeOperation = 'source-over';

    if (t !== null) {
      x.fillStyle = '#ffffff22';
      x.fillRect(0, 0, ancho, 4);
      x.fillStyle = '#ffb627';
      x.fillRect(0, 0, ancho * Math.min(1, Math.max(0, avance)), 4);
    }
  };

  return { medir, golpear, fallar, dibujar };
};

export type Pintor = ReturnType<typeof crearPintor>;
