# Publicar G1 en encorebiolabs.org

Nada de esto está hecho todavía. El orden importa: no conectes el dominio hasta completar el paso 1.

## 1. Token de CAPI

1. En Meta, abre Administrador de eventos → el Pixel 1221557583531922 → Configuración → API de conversiones → Generar token de acceso.
2. En Vercel, abre `encore-landing-g1` → Settings → Environment Variables. Crea `G1_META_CAPI_TOKEN`, marcada como **Sensitive** y solo para **Production**. No lo pegues en chats ni en el repositorio.

## 2. Producción en Vercel

1. En `encore-landing-g1` → Settings → Environments → Production, cambia la rama de producción de `main` a `feat/g1-white-landing`. Desde ese momento, cada push a esa rama publica G1.
2. Abre el último despliegue de la rama y elige **Promote to Production**.

## 3. Dominio

1. En `encore-landing-g1` → Settings → Domains, agrega `encorebiolabs.org`. No elijas redirigirlo a `www`.
2. En Cloudflare → encorebiolabs.org → DNS, crea estos registros con proxy **DNS only** (nube gris):

   | Tipo | Nombre | Valor |
   |---|---|---|
   | A | `@` | `216.150.1.1` |
   | A | `@` | `216.150.16.1` |

   Son los valores que Vercel recomendó para este proyecto el 25-dic-2026. Si la pantalla de Domains muestra otros, usa esos.
3. Si ya hay registros A, AAAA o CNAME en `@`, sustitúyelos. No toques los MX ni los TXT.
4. No crees Page Rules ni Redirect Rules para este dominio.
5. Espera a que Vercel marque el dominio como válido y emita el certificado.

`www` es opcional. Si lo quieres, agrégalo en Vercel como redirección a `encorebiolabs.org` y crea el CNAME que indique. Los anuncios deben usar siempre `https://encorebiolabs.org/`.

Con el proxy de Cloudflare activo (nube naranja), Meta recibiría la IP de Cloudflare en lugar de la del visitante.

## 4. Validaciones finales

- [ ] `curl -sI https://encorebiolabs.org/` responde 200, sin `location`.
- [ ] Con `G1_META_TEST_EVENT_CODE` puesto y el sitio desplegado otra vez, «Probar eventos» muestra un `PageView` de navegador y uno de servidor con el mismo `event_id`, y Meta deduplica uno.
- [ ] Se quitó `G1_META_TEST_EVENT_CODE` y se volvió a desplegar.
- [ ] Los dos CTA abren la tienda y la dirección conserva `fbclid`.
- [ ] En la tienda, una compra que llega desde G1 se atribuye solo a G1. Mientras la separación de eventos siga en vista previa, la tienda puede atribuirla a otro Pixel.
- [ ] El aviso de privacidad incluye la razón social y el domicilio del responsable.
- [ ] Lo que la landing afirma coincide con la tienda ese día: envío a México y Estados Unidos, folio antes del pago, guía al despachar, recolección en Ciudad Juárez o El Paso, precios en USD y MXN y COA a solicitud.
- [ ] La página abre bien en el navegador de Instagram y Facebook, en iPhone y Android.
- [ ] El dominio está verificado en el negocio de Meta que administra el Pixel G1.

## Volver atrás

En Vercel → Deployments, elige el despliegue anterior y **Instant Rollback**. Para sacar el sitio de línea, quita el dominio del proyecto. Santa no se ve afectada en ningún caso.
