// Genera dist/ a partir de src/ y del sitio elegido con LANDING_ID.
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { getSite } from '../sites/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Pixeles de otras landings. Si uno llega por error en la configuración, no se construye.
const FOREIGN_PIXELS = ['2250292459225991'];

export function readPixelId(site, env) {
  const id = (env[`${site.envPrefix}_META_PIXEL_ID`] ?? '').trim();
  if (id && !/^\d{10,20}$/.test(id)) throw new Error(`${site.envPrefix}_META_PIXEL_ID debe contener solo dígitos`);
  if (FOREIGN_PIXELS.includes(id)) throw new Error(`${site.envPrefix}_META_PIXEL_ID pertenece a otra landing`);
  return id;
}

export async function build({ env = process.env, outDir = path.join(root, 'dist') } = {}) {
  const site = getSite(env.LANDING_ID);
  const values = {
    host: site.host,
    title: site.title,
    description: site.description,
    headline: site.headline,
    intro: site.intro,
    pixelId: readPixelId(site, env),
    storeQuery: `utm_source=${site.utm.source}&amp;utm_medium=${site.utm.medium}&amp;utm_campaign=${site.utm.campaign}`,
  };

  await rm(outDir, { recursive: true, force: true });
  await cp(path.join(root, 'src'), outDir, { recursive: true });
  for (const page of ['index.html', 'privacidad.html']) {
    const file = path.join(outDir, page);
    const html = (await readFile(file, 'utf8')).replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (!(key in values)) throw new Error(`Marcador desconocido en ${page}: ${key}`);
      return values[key];
    });
    await writeFile(file, html);
  }
  return { site, outDir };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { site } = await build();
  console.log(`Landing ${site.id} lista en dist/`);
}
