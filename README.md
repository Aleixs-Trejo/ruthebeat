# Are U Beat?

Instrumentos musicales en el navegador, para móvil y escritorio. Toca, graba y descarga tu música, sin cuentas ni servidor.

**Pruébalo:** https://ruthebeat.vercel.app

## Instrumentos

### Teclado
- 88 teclas, con uno o dos teclados, zoom y varios dedos a la vez.
- Sintetizadores (entre ellos bajo y trompeta) e instrumentos grabados: piano, guitarra, cuerdas y saxo.
- Conexión de un teclado MIDI por USB.
- Sustain con el botón o la barra espaciadora.
- Con la computadora: `A W S E D F T G Y H U J` tocan una octava y los números `0` a `8` la cambian.

### Batería
- Vista de batería dibujada o de pads.
- Kits Rock, Pop, Rock 80's, Electrónico, Jazz, Lo-fi, Metal y Trap.
- Cada pieza muestra su tecla, y todas se pueden reasignar.
- El clic, el toque y la tecla golpean con la misma fuerza; el hi-hat cerrado corta al abierto.

### Estudio
- Proyectos con hasta 8 pistas, grabadas con el teclado o la batería, o cargadas desde un archivo.
- Volumen, paneo, silencio, solo y ajuste de entrada por pista; automatización por compás y limitador.
- Grabación con el micrófono sobre la mezcla.
- Vista de canción con secciones con nombre (intro, verso, coro).
- Práctica: las notas de una pista caen y se puntúa la precisión.
- Lo grabado guarda sus notas: se puede ajustar al ritmo y cambiar de instrumento o kit después.
- Exporta en MP3, WAV, pistas sueltas, MIDI o archivo de proyecto. Los proyectos se guardan en el dispositivo y se pueden respaldar.
- Editor de pistas en cuadrícula, hasta 64 compases: varios compases y tresillos, acordes, escalas, fuerza, flame, redoble, pedal, patrones, humanizar, deshacer y borrador automático.

## Afinador
- Afina un instrumento con el micrófono.

## En teclado y batería
- **Efectos:** compresor, wah, distorsión, bitcrusher, ecualizador, chorus, phaser, trémolo, eco y reverb.
- **Pista base:** carga un MP3, MP4 o WAV, recórtalo y toca encima. Detecta los BPM.
- **Metrónomo** y cuenta de entrada.
- **Grabación:** recorta, escucha y guarda en MP3 o WAV: la pista completa, solo lo que tocaste o ambas.

Tus ajustes se guardan en tu dispositivo y tus archivos no se suben a ningún lado.

## Desarrollo

Necesitas Node 22.12 o superior y [Bun](https://bun.sh).

```sh
bun install
bun dev        # servidor local en http://localhost:4321
bun test       # pruebas
bun run e2e    # pruebas de pantalla (Playwright)
bun run check  # revisión de tipos
bun run build  # sitio estático en dist/
bunx tauri build  # instalador de Windows (requiere Rust)
```

Con Node 22.14 no subas Astro por encima de 7.3, y no uses `bun --bun` para `astro dev`.

Hecho con Astro, Preact, nanostores, Tailwind CSS y Tone.js.

```
src/
  audio/       sonido (Web Audio y Tone.js)
  lib/         lógica pura y sus pruebas
  stores/      estado
  components/  interfaz
  pages/       portada, teclado, batería, Estudio y afinador
src-tauri/     aplicación de escritorio
```

## Créditos de las muestras

- Piano: [Salamander Grand Piano](https://github.com/Tonejs/audio), de Alexander Holm (CC BY 3.0).
- Guitarra, cuerdas y saxo: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) (CC BY 3.0).
- Batería: [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums), de Versilian Studios y Karoryfer Samples (CC0).
