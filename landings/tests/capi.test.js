import assert from 'node:assert/strict';
import test from 'node:test';
import { handleEvent } from '../lib/capi.js';

const ENV = { LANDING_ID: 'g1', VERCEL_ENV: 'production', G1_META_PIXEL_ID: '1221557583531922', G1_META_CAPI_TOKEN: 'token-g1' };
const EVENT = { event_name: 'PageView', event_id: '3f0c5f4e-6a3b-4c0e-9d52-0a1b2c3d4e5f', consent: true, fbp: 'fb.1.1700000000000.123', fbc: 'fb.1.1700000000000.AbC-1_2' };

async function send(body = EVENT, env = ENV, origin = 'https://encorebiolabs.org', metaStatus = 200) {
  const calls = [];
  const request = new Request('https://encorebiolabs.org/api/event', {
    method: 'POST',
    headers: { origin, 'x-real-ip': '203.0.113.7', 'user-agent': 'Prueba/1.0' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const response = await handleEvent(request, env, async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return Response.json({}, { status: metaStatus });
  });
  return { status: response.status, calls };
}

test('envía un PageView a G1 con el event_id recibido', async () => {
  const { status, calls } = await send();
  assert.equal(status, 204);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://graph.facebook.com/v27.0/1221557583531922/events');
  assert.ok(!calls[0].url.includes('token-g1'));
  const [event] = calls[0].body.data;
  assert.equal(event.event_id, EVENT.event_id);
  assert.equal(event.event_name, 'PageView');
  assert.equal(event.event_source_url, 'https://encorebiolabs.org/');
  assert.deepEqual(event.user_data, { client_ip_address: '203.0.113.7', client_user_agent: 'Prueba/1.0', fbp: EVENT.fbp, fbc: EVENT.fbc });
  assert.ok(!('test_event_code' in calls[0].body));
});

test('no contacta a Meta cuando el envío no está permitido', async () => {
  const cases = [
    [403, EVENT, { ...ENV, VERCEL_ENV: 'preview' }],
    [403, EVENT, ENV, 'https://info.encorebiolabs.mx'],
    [503, EVENT, { ...ENV, G1_META_CAPI_TOKEN: '' }],
    [503, EVENT, { ...ENV, G1_META_CAPI_TOKEN: '', META_CAPI_TOKEN: 'token-de-otra-landing' }],
    [403, { ...EVENT, consent: false }],
    [400, { ...EVENT, event_name: 'Lead' }],
    [400, { ...EVENT, event_id: 'x' }],
    [400, 'no es json'],
    [403, 'null'],
  ];
  for (const [expected, ...args] of cases) {
    const { status, calls } = await send(...args);
    assert.equal(status, expected);
    assert.equal(calls.length, 0);
  }
});

test('descarta identificadores mal formados e informa el fallo de Meta', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const { status, calls } = await send({ ...EVENT, fbp: 'x', fbc: { a: 1 } }, ENV, undefined, 400);
  assert.equal(status, 502);
  assert.ok(!('fbp' in calls[0].body.data[0].user_data) && !('fbc' in calls[0].body.data[0].user_data));
  assert.ok(!JSON.stringify(log.mock.calls).includes('token-g1'));
});
