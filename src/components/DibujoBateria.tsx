import { etiquetaTecla, type IdPieza, type Teclas } from '../lib/bateria';
import type { Zona } from './Bateria';

// Ilustración propia, vista desde el asiento. Cada zona tocable es una elipse o un grupo.
const sinToque = 'pointer-events-none';

// Un sector del platillo, para el brillo del metal.
const sector = (cx: number, cy: number, rx: number, ry: number, desde: number, hasta: number) => {
  const punto = (g: number) => `${cx + rx * Math.cos((g * Math.PI) / 180)} ${cy + ry * Math.sin((g * Math.PI) / 180)}`;
  return `M${cx} ${cy}L${punto(desde)}A${rx} ${ry} 0 0 1 ${punto(hasta)}Z`;
};

const punto = (cx: number, cy: number, rx: number, ry: number, g: number) =>
  [cx + rx * Math.cos((g * Math.PI) / 180), cy + ry * Math.sin((g * Math.PI) / 180)] as const;

const vuelta = (paso: number, desde = 0) => Array.from({ length: Math.ceil(360 / paso) }, (_, i) => desde + i * paso);

// Trípode cromado con sus abrazaderas.
const soporte = (x: number, y: number) => {
  const trazo = `M${x} ${y}V80M${x} 78l-8 10M${x} 78l8 10M${x} 78v11M${x} 66l-5 17M${x} 66l5 17`;
  return (
    <g class={sinToque} fill="none" stroke-linecap="round">
      <path d={trazo} stroke="#000" stroke-width="1.9" />
      <path d={trazo} stroke="#b7bdc7" stroke-width="1" />
      <path d={trazo} stroke="#fff" stroke-width="0.25" />
      {[y + (80 - y) * 0.45, 66, 78].map(a => (
        <rect key={a} x={x - 1.5} y={a - 1} width="3" height="2.2" rx="0.6" fill="url(#cromo)" stroke="#000" stroke-width="0.25" />
      ))}
      {[-8, 0, 8].map(d => (
        <ellipse key={d} cx={x + d} cy={d ? 88 : 89} rx="1.6" ry="0.8" fill="#111" />
      ))}
    </g>
  );
};

// Marca propia grabada en platillos y parches.
const marca = (x: number, y: number, tamano: number, color = '#2b2013') => (
  <text x={x} y={y} text-anchor="middle" font-size={tamano} font-weight="900" font-style="italic" letter-spacing="0.15" fill={color} opacity="0.8">
    RUTHEBEAT
  </text>
);

const platillo = (id: IdPieza, cx: number, cy: number, rx: number, ry: number) => (
  <>
    <ellipse cx={cx} cy={cy + 1.1} rx={rx} ry={ry} fill="#7a521a" />
    <ellipse data-pieza={id} cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#laton)" stroke="#ffe9a8" stroke-width="0.35" />
    <g class={sinToque}>
      {[[195, 235], [30, 65]].map(([a, b]) => (
        <path key={a} d={sector(cx, cy, rx, ry, a!, b!)} fill="#fff" opacity="0.32" />
      ))}
      {[210, 218, 44, 52].map(g => (
        <path key={g} d={sector(cx, cy, rx, ry, g, g + 3)} fill="#fff" opacity="0.3" />
      ))}
      {[[120, 150], [300, 335]].map(([a, b]) => (
        <path key={a} d={sector(cx, cy, rx, ry, a!, b!)} fill="#3d2b0c" opacity="0.16" />
      ))}
      {/* Surcos del torneado y marcas del martillado. */}
      {Array.from({ length: 16 }, (_, i) => 0.96 - i * 0.043).map(f => (
        <ellipse key={f} cx={cx} cy={cy} rx={rx * f} ry={ry * f} fill="none" stroke="#6d521f" stroke-width="0.09" />
      ))}
      {[0.44, 0.62, 0.8].map((f, anillo) =>
        vuelta(18, anillo * 7).map(g => {
          const [x, y] = punto(cx, cy, rx * f, ry * f, g);
          return <ellipse key={`${f}-${g}`} cx={x} cy={y} rx="0.55" ry="0.35" fill="#fff3c4" opacity="0.45" stroke="#8a6a28" stroke-width="0.1" />;
        }),
      )}
      <ellipse cx={cx - rx * 0.38} cy={cy - ry * 0.42} rx={rx * 0.42} ry={ry * 0.3} fill="url(#destello)" />
      {marca(cx, cy - ry * 0.55, rx * 0.11)}
      <ellipse cx={cx} cy={cy} rx={rx * 0.24} ry={ry * 0.24} fill="url(#laton)" stroke="#7d5f27" stroke-width="0.3" />
      <ellipse cx={cx} cy={cy} rx="2.6" ry="1.6" fill="#1c1c20" />
      <rect x={cx - 0.9} y={cy - 3.2} width="1.8" height="3" rx="0.5" fill="url(#cromo)" stroke="#000" stroke-width="0.2" />
    </g>
  </>
);

// Torres de afinación repartidas por el frente del casco.
const herrajes = (cx: number, cy: number, rx: number, ry: number, alto: number) =>
  [25, 55, 90, 125, 155].map(g => {
    const [x, y] = punto(cx, cy, rx, ry, g);
    return (
      <g key={g}>
        <rect x={x - 0.3} y={y} width="0.6" height={alto * 0.9} fill="#d5d9e0" />
        <rect x={x - 1} y={y + alto * 0.3} width="2" height={alto * 0.4} rx="1" fill="url(#cromo)" stroke="#000" stroke-width="0.2" />
        <rect x={x - 0.8} y={y - 0.2} width="1.6" height="1.6" rx="0.3" fill="url(#cromo)" stroke="#000" stroke-width="0.2" />
      </g>
    );
  });

// Vetas de la madera.
const vetas = (cx: number, cy: number, rx: number, ry: number, alto: number) =>
  [30, 44, 66, 78, 100, 112, 140, 150].map((g, i) => {
    const [x, y] = punto(cx, cy, rx, ry, g);
    return <path key={g} d={`M${x} ${y}q${i % 2 ? 0.9 : -0.9} ${alto / 2} 0 ${alto}`} fill="none" stroke={i % 3 ? '#1a0c05' : '#b0703c'} stroke-width="0.25" opacity="0.6" />;
  });

const tambor = (id: IdPieza, cx: number, cy: number, rx: number, ry: number, alto: number, parche: string) => (
  <>
    <path d={`M${cx - rx} ${cy}v${alto}a${rx} ${ry} 0 0 0 ${rx * 2} 0v${-alto}`} fill="url(#madera)" stroke="#000" stroke-width="0.5" />
    <path d={`M${cx - rx} ${cy + alto}a${rx} ${ry} 0 0 0 ${rx * 2} 0`} fill="none" stroke="url(#cromo)" stroke-width="1.3" />
    <g class={sinToque}>
      {vetas(cx, cy, rx, ry, alto)}
      {herrajes(cx, cy, rx, ry, alto)}
    </g>
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#cromo)" stroke="#000" stroke-width="0.4" />
    <ellipse data-pieza={id} cx={cx} cy={cy} rx={rx * 0.88} ry={ry * 0.88} fill={parche} stroke="#333" stroke-width="0.3" />
    <g class={sinToque}>
      <ellipse cx={cx} cy={cy} rx={rx * 0.8} ry={ry * 0.8} fill="none" stroke="#000" stroke-width="0.2" opacity="0.3" />
      {vuelta(45, 22).map(g => {
        const [x, y] = punto(cx, cy, rx * 0.68, ry * 0.68, g);
        return <ellipse key={g} cx={x} cy={y} rx="0.6" ry="0.4" fill="#4a4a52" opacity="0.6" />;
      })}
      <path d={sector(cx, cy, rx * 0.86, ry * 0.86, 190, 225)} fill="#fff" opacity="0.22" />
      <path d={sector(cx, cy, rx * 0.86, ry * 0.86, 232, 240)} fill="#fff" opacity="0.28" />
      {marca(cx, cy - ry * 0.45, rx * 0.12, '#222')}
      {vuelta(45).map(g => {
        const [x, y] = punto(cx, cy, rx * 0.94, ry * 0.94, g);
        return <circle key={g} cx={x} cy={y} r="0.55" fill="#e9ecf2" stroke="#333" stroke-width="0.2" />;
      })}
    </g>
  </>
);

// Dos parches como en la referencia: ambos suenan como el bombo.
const bombo = (cx: number) => (
  <>
    <ellipse cx={cx} cy="54" rx="21" ry="17" fill="url(#madera)" stroke="#000" stroke-width="0.5" />
    <g class={sinToque}>{vetas(cx, 53, 21, 17, 9)}</g>
    <ellipse data-pieza="bombo" cx={cx} cy="63" rx="21" ry="18" fill="url(#humo)" stroke="#c9822f" stroke-width="2.6" />
    <g class={sinToque}>
      <ellipse cx={cx} cy="63" rx="19.6" ry="16.7" fill="none" stroke="#111" stroke-width="0.5" />
      <ellipse cx={cx} cy="63" rx="16" ry="13.5" fill="none" stroke="#8d8d96" stroke-width="0.3" />
      <path d={sector(cx, 63, 18, 15, 195, 230)} fill="#fff" opacity="0.1" />
      {marca(cx, 56, 2.6, '#d9dbe2')}
      {vuelta(36, 18).map(g => {
        const [x, y] = punto(cx, 63, 21.6, 18.6, g);
        return <rect key={g} x={x - 0.8} y={y - 1.2} width="1.6" height="2.4" rx="0.6" fill="url(#cromo)" stroke="#000" stroke-width="0.25" />;
      })}
      {/* Pedal: maza, cadena y plataforma. */}
      <path d={`M${cx} 76v-9`} stroke="#c9ced6" stroke-width="0.7" />
      <ellipse cx={cx} cy="66.5" rx="2.2" ry="1.8" fill="#e8e2d2" stroke="#000" stroke-width="0.3" />
      <path d={`M${cx - 4} 77v-4M${cx + 4} 77v-4M${cx - 4} 74h8`} stroke="url(#cromo)" stroke-width="0.9" fill="none" />
      <path d={`M${cx - 2.5} 75h5l2 13h-9z`} fill="url(#cromo)" stroke="#000" stroke-width="0.4" />
      <path d={`M${cx - 2} 79h4M${cx - 2.4} 81.5h4.8M${cx - 2.8} 84h5.6M${cx - 3.2} 86.5h6.4`} stroke="#3a3d44" stroke-width="0.45" />
    </g>
  </>
);

export const DibujoBateria = ({ zona, teclas }: { zona: Zona; teclas: Teclas }) => {
  const letra = (id: IdPieza, x: number, y: number) => {
    const texto = etiquetaTecla(teclas[id]);
    const ancho = Math.max(6, texto.length * 2.6 + 2);
    return (
      <g class={sinToque} aria-hidden="true">
        <rect x={x - ancho / 2} y={y - 3} width={ancho} height="6" rx="1.4" fill="#15132b" stroke="#fff" stroke-width="0.35" opacity="0.92" />
        <text x={x} y={y + 1.5} text-anchor="middle" font-size="4.2" font-weight="800" fill="#fff">{texto}</text>
      </g>
    );
  };

  return (
    <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid meet" class="size-full touch-none overflow-visible select-none">
      <defs>
        <radialGradient id="laton" cx="0.42" cy="0.38" r="0.7">
          <stop offset="0" stop-color="#fff6cf" />
          <stop offset="0.3" stop-color="#f0c65c" />
          <stop offset="0.65" stop-color="#b9852a" />
          <stop offset="0.85" stop-color="#e2b650" />
          <stop offset="1" stop-color="#8a5f17" />
        </radialGradient>
        <linearGradient id="madera">
          <stop offset="0" stop-color="#3b2438" />
          <stop offset="0.28" stop-color="#e9dfe6" />
          <stop offset="0.45" stop-color="#8a7686" />
          <stop offset="0.75" stop-color="#c9a27c" />
          <stop offset="1" stop-color="#4a2a30" />
        </linearGradient>
        <linearGradient id="cromo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#f4f6fa" />
          <stop offset="0.4" stop-color="#8b9099" />
          <stop offset="0.65" stop-color="#e3e6ec" />
          <stop offset="1" stop-color="#666a73" />
        </linearGradient>
        <radialGradient id="humo">
          <stop offset="0" stop-color="#ffd08a" />
          <stop offset="0.55" stop-color="#b4641f" />
          <stop offset="1" stop-color="#3a1a18" />
        </radialGradient>
        <radialGradient id="blanco" cx="0.45" cy="0.4" r="0.65">
          <stop offset="0.3" stop-color="#fffdf8" />
          <stop offset="0.8" stop-color="#d8d0d6" />
          <stop offset="1" stop-color="#a8929f" />
        </radialGradient>
        {[
          ['destello', '#ffffff', 0.85],
          ['sala', '#8a2f62', 0.9],
          ['calido', '#ffab45', 0.75],
          ['magenta', '#ff4f9a', 0.45],
          ['frio', '#6fb6ff', 0.35],
        ].map(([id, color, opacidad]) => (
          <radialGradient key={id} id={id as string}>
            <stop offset="0" stop-color={color as string} stop-opacity={opacidad} />
            <stop offset="1" stop-color={color as string} stop-opacity="0" />
          </radialGradient>
        ))}
      </defs>
      {/* Escenario: se funde con el fondo de la página y refleja luz desde el piso. */}
      <g class={sinToque}>
        <ellipse cx="80" cy="48" rx="95" ry="60" fill="url(#sala)" />
        <ellipse cx="14" cy="70" rx="44" ry="30" fill="url(#magenta)" />
        <ellipse cx="148" cy="68" rx="42" ry="30" fill="url(#frio)" />
        <g data-luz opacity="0.55">
          <ellipse cx="76" cy="72" rx="70" ry="27" fill="url(#calido)" />
        </g>
        {[[30, 9], [42, 13], [55, 17]].map(([rx, ry]) => (
          <ellipse key={rx} cx="76" cy="77" rx={rx} ry={ry} fill="none" stroke="#ffc27a" stroke-width="0.5" opacity="0.35" />
        ))}
        {[[50, 80, 24], [101, 80, 24], [138, 82, 21], [76, 78, 16]].map(([x, y, r]) => (
          <ellipse key={x} cx={x} cy={y} rx={r} ry="4" fill="#000" opacity="0.4" />
        ))}
        {/* Reflejo de cada platillo en el aire. */}
        {[[34, 14, 34], [78, 10, 26], [126, 17, 38], [21, 46, 29]].map(([x, y, r]) => (
          <ellipse key={x} cx={x} cy={y} rx={r} ry={r! * 0.6} fill="url(#calido)" opacity="0.4" />
        ))}
        <ellipse cx="76" cy="92" rx="15" ry="7" fill="#26162a" stroke="#000" stroke-width="0.6" />
        <ellipse cx="76" cy="91" rx="12" ry="5" fill="none" stroke="#c9822f" stroke-width="0.4" />
      </g>
      {soporte(34, 14)}
      {soporte(126, 17)}
      {soporte(78, 10)}
      {soporte(21, 48)}
      {soporte(76, 62)}
      {soporte(117, 44)}

      <g {...zona('bombo')}>
        {bombo(50)}
        {bombo(101)}
        {letra('bombo', 52, 73)}
      </g>

      <g {...zona('crash')}>
        {platillo('crash', 34, 14, 23, 11)}
        {letra('crash', 34, 20)}
      </g>
      {/* China: el borde va doblado hacia arriba. */}
      <g {...zona('china')}>
        {platillo('china', 78, 10, 17, 8.5)}
        <ellipse cx="78" cy="10" rx="13.5" ry="6.7" fill="none" stroke="#5c3d0e" stroke-width="0.9" class={sinToque} />
        <ellipse cx="78" cy="9.4" rx="13.5" ry="6.7" fill="none" stroke="#ffe9a8" stroke-width="0.35" class={sinToque} />
        {letra('china', 78, 13)}
      </g>
      <g {...zona('ride')}>
        {platillo('ride', 126, 17, 26, 13)}
        {letra('ride', 126, 26)}
      </g>
      <g {...zona('campana')}>
        <ellipse data-pieza="campana" cx="126" cy="16" rx="7" ry="4.5" fill="url(#laton)" stroke="#000" stroke-width="0.4" />
        {letra('campana', 126, 14)}
      </g>

      <g {...zona('tom1')}>
        {tambor('tom1', 62, 28, 13, 10, 10, 'url(#blanco)')}
        {letra('tom1', 62, 28)}
      </g>
      <g {...zona('tom2')}>
        {tambor('tom2', 92, 27, 14.5, 11, 11, 'url(#blanco)')}
        {letra('tom2', 92, 27)}
      </g>
      <g {...zona('tom-piso')}>
        {tambor('tom-piso', 138, 56, 18, 13, 18, 'url(#blanco)')}
        {letra('tom-piso', 138, 56)}
      </g>

      {/* Caja: el aro es el borde. */}
      <g {...zona('aro')}>
        {tambor('aro', 76, 53, 19, 13, 9, '#d7dae2')}
        {letra('aro', 61, 47)}
      </g>
      <g {...zona('caja')}>
        <ellipse data-pieza="caja" cx="76" cy="53" rx="13.5" ry="9" fill="url(#blanco)" stroke="#6b6f7a" stroke-width="0.4" />
        <g class={sinToque}>
          <ellipse cx="76" cy="53" rx="5" ry="3.3" fill="#aeb2b8" />
          <ellipse cx="76" cy="53" rx="11.5" ry="7.6" fill="none" stroke="#b9bab4" stroke-width="0.2" />
          {marca(76, 48, 1.8, '#333')}
        </g>
        {letra('caja', 76, 53)}
      </g>

      {/* Hi-hat: el borde suena abierto y el centro cerrado. */}
      <g {...zona('hihat-abierto')}>
        {platillo('hihat-abierto', 21, 46, 20, 11)}
        {letra('hihat-abierto', 7, 46)}
      </g>
      <g {...zona('hihat')}>
        <ellipse data-pieza="hihat" cx="21" cy="45.5" rx="11" ry="6" fill="url(#laton)" stroke="#000" stroke-width="0.4" />
        <ellipse cx="21" cy="43.5" rx="1.7" ry="1.1" fill="#2a2a2e" class={sinToque} />
        {letra('hihat', 24, 47)}
      </g>

      <g {...zona('hihat-pedal')}>
        <path data-pieza="hihat-pedal" d="M24 70h9l3 16H21z" fill="url(#cromo)" stroke="#000" stroke-width="0.5" />
        <path d="M24.5 75h8M23.5 79h10" stroke="#333" stroke-width="0.5" class={sinToque} />
        {letra('hihat-pedal', 28.5, 82)}
      </g>

      <g {...zona('cencerro')}>
        <path data-pieza="cencerro" d="M113 34h8l3.5 13h-15z" fill="url(#cromo)" stroke="#000" stroke-width="0.5" />
        {letra('cencerro', 117, 42)}
      </g>

      <g {...zona('pandereta')}>
        <circle data-pieza="pandereta" cx="151" cy="36" r="7.5" fill="#e8d3a2" stroke="#6b4320" stroke-width="2.6" />
        {[0, 60, 120, 180, 240, 300].map(g => (
          <ellipse key={g} cx="151" cy="28.5" rx="1.7" ry="1" fill="url(#cromo)" stroke="#000" stroke-width="0.3" transform={`rotate(${g} 151 36)`} />
        ))}
        {letra('pandereta', 151, 36)}
      </g>
    </svg>
  );
};
