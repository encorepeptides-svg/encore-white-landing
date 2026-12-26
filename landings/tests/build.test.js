import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { build } from '../scripts/build.js';

const G1 = '1221557583531922';
const SANTA = '2250292459225991';
const tempDir = () => mkdtemp(path.join(os.tmpdir(), 'landing-'));

async function listFiles(dir) {
  const names = await readdir(dir, { recursive: true });
  const files = [];
  for (const name of names) if ((await stat(path.join(dir, name))).isFile()) files.push(name);
  return files;
}

test('la salida solo contiene el Pixel configurado y ningún rastro de Santa', async () => {
  const { outDir } = await build({ env: { LANDING_ID: 'g1', G1_META_PIXEL_ID: G1, G1_META_CAPI_TOKEN: 'secreto-capi' }, outDir: await tempDir() });
  const text = (await Promise.all((await listFiles(outDir)).filter((f) => /\.(html|css|js)$/.test(f)).map((f) => readFile(path.join(outDir, f), 'utf8')))).join('\n');
  const ids = new Set(text.match(/\b\d{15,17}\b/g));
  assert.deepEqual([...ids], [G1]);
  assert.doesNotMatch(text, /goveman|santa|info\.encorebiolabs|\/es\/ig|secreto-capi/i);
});

test('el HTML cumple los requisitos de contenido', async () => {
  const { outDir } = await build({ env: { LANDING_ID: 'g1' }, outDir: await tempDir() });
  const html = await readFile(path.join(outDir, 'index.html'), 'utf8');
  assert.equal(html.match(/>Ver catálogo de investigación<\/a>/g).length, 2);
  assert.match(html, /<meta name="robots" content="noindex, follow">/);
  assert.match(html, /Sitio informativo/);
  assert.match(html, /Uso de investigación exclusivamente\. No son medicamentos\./);
  assert.doesNotMatch(html, /<iframe|http-equiv|<style|style=|\shidden|\{\{/i);
  const js = await readFile(path.join(outDir, 'app.js'), 'utf8');
  assert.doesNotMatch(js, /userAgent|location\.(replace|assign)|location(\.href)?\s*=[^=]|window\.open|Lead/);
});

test('todos los assets publicados se usan', async () => {
  const { outDir } = await build({ env: { LANDING_ID: 'g1' }, outDir: await tempDir() });
  const files = await listFiles(outDir);
  const text = (await Promise.all(files.filter((f) => /\.(html|css)$/.test(f)).map((f) => readFile(path.join(outDir, f), 'utf8')))).join('\n');
  for (const file of files.filter((f) => f.startsWith('assets/') && !f.includes('LICENSE'))) assert.ok(text.includes(`/${file}`), file);
});

test('la construcción rechaza configuraciones equivocadas', async () => {
  const outDir = await tempDir();
  await assert.rejects(build({ env: {}, outDir }), /LANDING_ID/);
  await assert.rejects(build({ env: { LANDING_ID: 'g1', G1_META_PIXEL_ID: SANTA }, outDir }), /otra landing/);
  await assert.rejects(build({ env: { LANDING_ID: 'g1', G1_META_PIXEL_ID: 'abc' }, outDir }), /dígitos/);
});
