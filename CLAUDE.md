# Landings de Encore Bio Labs

Dos sitios independientes en un repositorio. Los textos van en español.

| Sitio | Código | Proyecto de Vercel | Dominio |
|---|---|---|---|
| Santa | `index.html` en la raíz | `encore-white-landing` | info.encorebiolabs.mx |
| G1 | `landings/` | `encore-landing-g1` (Root Directory: `landings`) | encorebiolabs.org, sin conectar |

## Reglas

- Un push a `main` publica Santa. No cambies la raíz al trabajar en G1.
- No fusiones `feat/g1-white-landing` en `main`: Vercel serviría `landings/` como archivos sueltos en info.encorebiolabs.mx. G1 se publica desde su propia rama (ver `docs/g1-publicacion.md`).
- Santa y G1 no comparten Pixel, token, audiencias, eventos ni variables. La propuesta de medición de Santa vive aparte, en el PR 1.
- Los CTA de G1 van a `/es`. No uses `/es/ig`: es la ruta de la campaña de Santa.
- Todo lo que diga la página debe ser cierto en la tienda ese día. No publiques precios, tarifas ni plazos aquí.
- Mismo HTML para todos: sin detección de user agent, redirecciones automáticas, texto oculto, contadores ni claims médicos.
- El aviso «Uso de investigación exclusivamente. No son medicamentos.» va en la barra superior, junto a cada CTA y en el pie.

## Arquitectura de `landings/`

- `src/`: plantilla. `index.html`, `privacidad.html`, `styles.css`, `app.js` y `assets/`.
- `sites/<id>.js`: datos de cada landing (dominio, titular, UTM y prefijo de variables). Se registra en `sites/index.js`.
- `scripts/build.js`: llena los marcadores `{{…}}` y escribe `dist/`. Falla si falta `LANDING_ID` o si el Pixel es de otra landing.
- `api/event.js` y `lib/capi.js`: Conversions API.
- `vercel.json`: construcción y cabeceras, incluida la CSP.

Para otra landing: crea `sites/<id>.js`, regístralo y crea un proyecto de Vercel propio con sus variables. No reutilices el proyecto de G1.

## Medición

1. Sin permiso no se carga nada de Meta ni se crean cookies.
2. Al aceptar, el navegador envía `PageView` con `trackSingle` al Pixel G1, y `/api/event` envía la copia de servidor con el mismo `event_id`. Meta conserva uno.
3. Solo se envía en `https://encorebiolabs.org`. Las vistas previas muestran el aviso, pero no envían eventos.
4. Un clic en el CTA no genera eventos. No existe `Lead`.
5. Los enlaces a la tienda conservan `fbclid` y los `utm_*`. Cualquier otro parámetro se descarta.

La cuenta publicitaria de G1 es 1685397709956684. El código no la usa.

## Variables (proyecto `encore-landing-g1`)

| Variable | Tipo | Uso |
|---|---|---|
| `LANDING_ID` | normal | `g1` |
| `G1_META_PIXEL_ID` | normal, pública | Pixel G1. Vacía, la landing funciona sin medición |
| `G1_META_CAPI_TOKEN` | sensible, solo Production | Token de Conversions API de G1. Pendiente |
| `G1_META_TEST_EVENT_CODE` | normal, opcional | Código de «Probar eventos». Quitar después de probar |

Tras cambiar una variable hay que volver a desplegar.

## Pruebas

```
cd landings
npm test                    # construcción, CAPI y navegador
LANDING_ID=g1 npm run build # genera dist/
```

Las pruebas de navegador necesitan Playwright con Chromium. Simulan el dominio real con un Pixel falso: no contactan a Meta ni a la tienda.
