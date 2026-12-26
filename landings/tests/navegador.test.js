// Pruebas en Chromium. Simulan https://encorebiolabs.org con dist/ y un
// Pixel falso: nada llega a Meta ni a la tienda.
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { handleEvent } from '../lib/capi.js';
import { build } from '../scripts/build.js';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const PIXEL = '1221557583531922';
const ENV = { LANDING_ID: 'g1', VERCEL_ENV: 'production', G1_META_PIXEL_ID: PIXEL, G1_META_CAPI_TOKEN: 'token-g1' };
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const FAKE_PIXEL = `
  document.cookie = '_fbp=fb.1.1700000000000.42; Path=/';
  const queued = window.fbq.queue;
  window.received = [...queued].map((args) => [...args]);
  window.fbq.callMethod = (...args) => window.received.push(args);`;

let browser;
let outDir;
before(async () => {
  ({ outDir } = await build({ env: ENV, outDir: await mkdtemp(path.join(os.tmpdir(), 'landing-')) }));
  browser = await chromium.launch();
});
after(() => browser?.close());

async function visit({ host = 'encorebiolabs.org', url = '/', ...options } = {}) {
  const context = await browser.newContext(options);
  const seen = { external: [], capi: [], navigations: [] };
  await context.route('**/*', async (route) => {
    const request = route.request();
    const target = new URL(request.url());
    if (request.isNavigationRequest()) seen.navigations.push(target.href);
    if (target.host === host) {
      if (target.pathname === '/api/event') {
        const response = await handleEvent(
          new Request(target, { method: 'POST', headers: { origin: `https://${host}` }, body: request.postData() }),
          ENV,
          async (metaUrl, init) => { seen.capi.push({ url: metaUrl, ...JSON.parse(init.body) }); return Response.json({}); },
        );
        return route.fulfill({ status: response.status });
      }
      let file = target.pathname === '/' ? 'index.html' : target.pathname.slice(1);
      if (!path.extname(file)) file += '.html';
      return route.fulfill({ body: await readFile(path.join(outDir, file)), contentType: TYPES[path.extname(file)] });
    }
    if (target.host === 'www.encorebiolabs.mx') return route.fulfill({ body: 'tienda', contentType: 'text/html' });
    seen.external.push(target.href);
    if (target.host === 'connect.facebook.net') return route.fulfill({ body: FAKE_PIXEL, contentType: 'text/javascript' });
    return route.abort();
  });
  const page = await context.newPage();
  await page.goto(`https://${host}${url}`);
  return { page, context, seen };
}

test('no hay redirección automática ni solicitudes externas sin permiso', async () => {
  const { page, context, seen } = await visit({ url: '/?fbclid=abc' });
  await page.waitForTimeout(4000);
  assert.equal(seen.navigations.length, 1);
  assert.deepEqual(seen.external, []);
  assert.deepEqual(seen.capi, []);
  assert.deepEqual(await context.cookies(), []);
  await context.close();
});

test('los dos CTA abren la tienda con un clic y conservan solo la atribución permitida', async () => {
  for (const index of [0, 1]) {
    const { page, context } = await visit({ url: '/?utm_source=ig&utm_campaign=g1_dic&fbclid=IwAR_x-1&gclid=no&email=a%40b.mx' });
    await page.getByRole('link', { name: 'Ver catálogo de investigación' }).nth(index).click();
    await page.waitForURL('https://www.encorebiolabs.mx/**');
    const url = new URL(page.url());
    assert.equal(url.pathname, '/es');
    assert.deepEqual(Object.fromEntries(url.searchParams), { utm_source: 'ig', utm_campaign: 'g1_dic', fbclid: 'IwAR_x-1' });
    await context.close();
  }
});

test('sin parámetros, el CTA usa los UTM de la landing; la atribución sobrevive al aviso de privacidad', async () => {
  const plain = await visit();
  const href = await plain.page.locator('.btn').first().getAttribute('href');
  assert.deepEqual(Object.fromEntries(new URL(href).searchParams), { utm_source: 'encorebiolabs.org', utm_medium: 'referral', utm_campaign: 'g1', utm_content: 'cta_principal' });
  await plain.context.close();

  const { page, context } = await visit({ url: '/?fbclid=abc' });
  await page.locator('#contacto').getByRole('link', { name: 'Aviso de privacidad' }).click();
  await page.getByRole('link', { name: 'Volver al inicio' }).click();
  await page.waitForURL('**/?fbclid=abc');
  assert.match(await page.locator('.btn').first().getAttribute('href'), /fbclid=abc/);
  await context.close();
});

test('al aceptar hay un PageView por canal, con el mismo event_id y solo en G1', async () => {
  const { page, context, seen } = await visit({ url: '/?fbclid=AbC' });
  await page.getByRole('button', { name: 'Aceptar' }).click();
  await page.waitForFunction(() => window.received);
  await page.waitForTimeout(900);
  const browserEvents = (await page.evaluate(() => window.received)).filter(([name]) => name.startsWith('track'));
  assert.equal(browserEvents.length, 1);
  assert.deepEqual(browserEvents[0].slice(0, 3), ['trackSingle', PIXEL, 'PageView']);
  assert.equal(seen.capi.length, 1);
  assert.ok(seen.capi[0].url.includes(`/${PIXEL}/events`));
  assert.equal(seen.capi[0].data[0].event_id, browserEvents[0][4].eventID);
  assert.match(seen.capi[0].data[0].user_data.fbc, /^fb\.1\.\d+\.AbC$/);
  assert.equal(seen.capi[0].data[0].user_data.fbp, 'fb.1.1700000000000.42');

  // Un clic en el CTA no crea eventos.
  await page.evaluate(() => document.addEventListener('click', (event) => event.preventDefault()));
  await page.locator('.btn').first().click();
  await page.waitForTimeout(300);
  assert.equal((await page.evaluate(() => window.received)).filter(([name]) => name.startsWith('track')).length, 1);
  assert.equal(seen.capi.length, 1);
  assert.deepEqual(seen.external, ['https://connect.facebook.net/en_US/fbevents.js']);

  // Retirar el permiso borra las cookies y detiene la medición en la siguiente visita.
  await page.getByRole('button', { name: 'Preferencias de publicidad' }).click();
  await page.getByRole('button', { name: 'Rechazar' }).click();
  assert.deepEqual(await context.cookies(), []);
  await page.reload();
  await page.waitForTimeout(700);
  assert.equal(seen.capi.length, 1);
  assert.equal(seen.external.length, 1);
  await context.close();
});

test('si el visitante sale enseguida, la copia de servidor se envía una sola vez', async () => {
  const { page, context } = await visit();
  // El envío ocurre al cerrar la página, donde Playwright no lo intercepta: se anota aquí.
  await page.evaluate(() => {
    window.fetch = async (url, init) => { localStorage.setItem('envios', (localStorage.getItem('envios') ?? '') + url + init.body + '\n'); };
  });
  await page.getByRole('button', { name: 'Aceptar' }).click();
  await page.locator('.btn').first().click();
  await page.waitForURL('https://www.encorebiolabs.mx/**');
  await page.goto('https://encorebiolabs.org/privacidad');
  const sent = (await page.evaluate(() => localStorage.getItem('envios') ?? '')).trim().split('\n');
  assert.equal(sent.length, 1);
  assert.match(sent[0], /^\/api\/event\{"event_name":"PageView"/);
  await context.close();
});

test('una vista previa nunca envía eventos, aunque se acepte', async () => {
  const { page, context, seen } = await visit({ host: 'g1-preview.vercel.app' });
  await page.getByRole('button', { name: 'Aceptar' }).click();
  await page.waitForTimeout(900);
  assert.deepEqual([seen.external, seen.capi], [[], []]);
  await context.close();
});

const mobile = devices['iPhone 13'];
const SIZES = [
  { name: 'escritorio 1440', viewport: { width: 1440, height: 900 } },
  { name: 'móvil 390', ...mobile, defaultBrowserType: undefined, viewport: { width: 390, height: 844 } },
  { name: 'móvil 360', ...devices['Galaxy S9+'], defaultBrowserType: undefined, viewport: { width: 360, height: 800 } },
];
for (const { name, defaultBrowserType, ...options } of SIZES) {
  test(`diseño en ${name}`, async () => {
    const { page, context } = await visit(options);
    await page.evaluate(() => document.fonts.ready);
    const layout = await page.evaluate(() => {
      const barTop = document.querySelector('.consent').getBoundingClientRect().top;
      const hides = (el) => ['hidden', 'clip'].includes(getComputedStyle(el).overflowY);
      const clipped = (el) => el.scrollWidth > el.clientWidth + 1 || (hides(el) && el.scrollHeight > el.clientHeight + 1);
      return {
        inner: innerWidth,
        scroll: document.documentElement.scrollWidth,
        items: ['h1', '.hero .ruo', '.hero .btn', '.notice-bar'].map((selector) => {
          const el = document.querySelector(selector);
          const box = el.getBoundingClientRect();
          return { selector, ok: box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= barTop && !clipped(el) };
        }),
      };
    });
    assert.equal(layout.inner, options.viewport.width);
    assert.equal(layout.scroll, layout.inner);
    for (const item of layout.items) assert.ok(item.ok, `${item.selector} recortado o cubierto`);

    // Privacidad, contacto y RUO.
    assert.equal(await page.locator('#contacto a[href^="mailto:support@encorebiolabs.com"]').isVisible(), true);
    assert.equal(await page.locator('#contacto a[href="https://wa.me/19153595448"]').isVisible(), true);
    await page.getByRole('button', { name: 'Rechazar' }).click();
    await page.locator('.footer').getByRole('link', { name: 'Aviso de privacidad' }).click();
    await page.getByRole('heading', { level: 1, name: 'Aviso de privacidad' }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), options.viewport.width);
    assert.equal(await page.locator('.notice-bar').isVisible(), true);
    await context.close();
  });
}
