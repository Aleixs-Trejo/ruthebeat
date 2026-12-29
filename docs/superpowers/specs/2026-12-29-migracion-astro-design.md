# Migración de Are U Beat? a Astro

## Intención
La misma app publicada (portada, teclado y batería "en construcción"), rehecha en Astro. Las funciones nuevas quedan fuera.

## Enfoques
- A (elegido): Astro 7, TypeScript, Tailwind v4 y Bun, sin framework de UI. Es lo más ligero para lo que hace la app.
- B: lo mismo con Preact. Se descarta porque aún no hay estado de interfaz que lo justifique.

## Cambios aprobados respecto del original
- Un solo sintetizador reutilizado.
- Rutas reales en lugar de hash; los enlaces antiguos redirigen.
- "Go Back" lleva al inicio si no hay historial propio.
- Sin desbordes a 375 px.
- Despliegue en Vercel por CLI; la rama `gh-pages` sigue sirviendo la versión anterior.
