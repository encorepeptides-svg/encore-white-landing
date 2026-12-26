// Conversions API: copia de servidor del PageView que ya envió el navegador.
// Ambos llevan el mismo event_id y Meta conserva uno solo.
import { getSite } from '../sites/index.js';

const GRAPH_VERSION = 'v27.0';
const ALLOWED_EVENTS = new Set(['PageView']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FBP = /^fb\.\d\.\d+\.\d+$/;
const FBC = /^fb\.\d\.\d+\.[\w-]{1,500}$/;

const reply = (status, error) => (error ? Response.json({ error }, { status }) : new Response(null, { status }));

export async function handleEvent(request, env, fetchImpl = fetch) {
  const site = getSite(env.LANDING_ID);
  const pixelId = env[`${site.envPrefix}_META_PIXEL_ID`]?.trim();
  const token = env[`${site.envPrefix}_META_CAPI_TOKEN`]?.trim();
  const testCode = env[`${site.envPrefix}_META_TEST_EVENT_CODE`]?.trim();

  if (env.VERCEL_ENV !== 'production') return reply(403, 'solo_produccion');
  if (request.headers.get('origin') !== `https://${site.host}`) return reply(403, 'origen_no_permitido');
  if (!pixelId || !token) return reply(503, 'capi_sin_configurar');

  let body;
  try {
    body = await request.json();
  } catch {
    return reply(400, 'json_no_valido');
  }
  if (body?.consent !== true) return reply(403, 'sin_permiso');
  if (!ALLOWED_EVENTS.has(body.event_name)) return reply(400, 'evento_no_permitido');
  if (!UUID.test(body.event_id)) return reply(400, 'event_id_no_valido');

  const userData = {
    client_ip_address: request.headers.get('x-real-ip') ?? undefined,
    client_user_agent: request.headers.get('user-agent') ?? undefined,
    fbp: FBP.test(body.fbp) ? body.fbp : undefined,
    fbc: FBC.test(body.fbc) ? body.fbc : undefined,
  };

  try {
    const response = await fetchImpl(`https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        data: [
          {
            event_name: body.event_name,
            event_id: body.event_id,
            event_time: Math.floor(Date.now() / 1000),
            action_source: 'website',
            event_source_url: `https://${site.host}/`,
            user_data: userData,
          },
        ],
        ...(testCode ? { test_event_code: testCode } : {}),
        access_token: token,
      }),
    });
    if (response.ok) return reply(204);
    const detail = await response.json().catch(() => null);
    console.error('Meta rechazó el evento', response.status, detail?.error?.code, detail?.error?.fbtrace_id);
  } catch (error) {
    console.error('No se pudo contactar a Meta', error.name);
  }
  return reply(502, 'meta_no_disponible');
}
