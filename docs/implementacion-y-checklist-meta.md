# Landing info.encorebiolabs.mx: implementación y checklist Meta

## Cómo está publicada
- Es un solo `index.html` estático (CSS en `<style>`, imágenes incrustadas en base64, sin JavaScript).
- Repo `encorepeptides-svg/encore-white-landing` → proyecto de Vercel `encore-white-landing`. Cada push a `main` publica en https://info.encorebiolabs.mx. Otras ramas generan solo una vista previa.
- No hace falta WordPress ni Shopify. Si algún día se mueve a uno de ellos, pega el HTML en una página en blanco sin el tema de la tienda (sin carrito, pop-ups, chat ni contadores del tema) y conserva el aviso antes del botón principal y en el pie.

## Reglas para editarla
- El aviso de uso en investigación va arriba (barra), antes del botón principal del hero y completo en el pie. No lo quites ni lo escondas con CSS.
- Las políticas apuntan a las páginas reales del .mx: `/es/legal/privacy`, `/es/legal/terms`, `/es/legal/shipping-returns` y `/es/legal/research-use-only` (Aviso Legal).
- Sin scripts que cambien el contenido según user agent, IP, país o referer, y sin redirecciones automáticas. Todos los visitantes, incluido el revisor de Meta, ven la misma página.
- Todo lo que diga la página tiene que ser cierto en el checkout ese día. Si cambia el 30%, el tope, el envío o los métodos de pago, cambia la página en el mismo paso.
- Dirección fiscal y RFC: no se publican placeholders. Se agregan al pie cuando estén confirmados.

## Checklist antes de lanzar un anuncio (5 puntos)
1. La URL del anuncio es https://info.encorebiolabs.mx y abre igual en el navegador de Instagram y en Safari de iPhone, sin redirecciones.
2. El texto, la imagen y el video del anuncio no mencionan salud, peso, uso humano, dosis ni productos sensibles, y no usan urgencia ni contadores.
3. El 30%, los escalones, el tope de 40%, el envío y los métodos de pago de la página coinciden con lo que cobra el checkout ese día (la tarifa del 30% vence el 31-dic-2026).
4. Los cuatro enlaces legales y el correo/WhatsApp del pie abren bien.
5. La segmentación no usa intereses de salud (peso, obesidad, diabetes, medicamentos, hormonas, fertilidad).
