import g1 from './g1.js';
import g2 from './g2.js';

const sites = { g1, g2 };

export function getSite(id) {
  const site = Object.hasOwn(sites, id ?? '') ? sites[id] : null;
  if (!site) throw new Error(`LANDING_ID no válido: ${id ?? '(vacío)'}. Opciones: ${Object.keys(sites).join(', ')}`);
  return site;
}
