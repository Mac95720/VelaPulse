# VelaPulse PWA (v2.0.0)

Rediseño limpio desde cero de la PWA de análisis direccional de velas con Twelve Data, manteniendo las mismas condiciones del proyecto.

## Estructura
- `index.html`, `styles.css`, `app.js`, `sw.js`, `manifest.webmanifest`
- `api/twelvedata.js`
- `engine/indicators.js`, `engine/priceAction.js`, `engine/patterns.js`, `engine/predictor.js`, `engine/stats.js`
- `ui/chart.js`, `ui/components.js`

## Despliegue en GitHub Pages
1. Descomprime `velapulse-pwa-v2.0.0.zip` y sube el contenido de `velapulse-pwa/` a tu repositorio.
2. En **Settings → Pages**, publica desde la rama principal y carpeta `/ (root)`.
3. Abre la URL, ve a **API & PWA**, guarda tu clave de Twelve Data y prueba conexión.
