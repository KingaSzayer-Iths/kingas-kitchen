import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { createUploadHandler } from '../../supabase/functions/upload-recipe-image/handler.ts';

const fixtures = process.env.KINGAS_IMAGE_FIXTURES;
// HTTP-testet använder en liten syntetisk WebP; verklig avkodning täcks separat.
const valid = fixtures ? readFileSync(join(fixtures, 'small.bin')) : Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64');
const config = {
  supabaseUrl: 'http://local-test.invalid',
  publishableKey: 'synthetic-public-key',
  serverKey: 'synthetic-server-key',
  adminUserId: '00000000-0000-4000-8000-000000000001',
  allowedOrigins: ['http://localhost:5173'],
};

function harness({ authResponse, uploadResponse, decodeFailure, rejectAction } = {}) {
  const calls = [];
  const implementation = createUploadHandler(config, {
    fetch: async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith('/auth/v1/user')) {
        return authResponse ? authResponse() : Response.json({ id: config.adminUserId, role: 'authenticated' });
      }
      if (url.endsWith('/rpc/recipe_image_manage')) {
        const { p_action } = JSON.parse(options.body);
        assert.ok(['claim', 'complete_upload'].includes(p_action));
        return Response.json({ ok: p_action !== rejectAction });
      }
      assert.match(url, /\/storage\/v1\/object\/recipe-images\/recipes\/[0-9a-f-]{36}\.webp$/);
      return uploadResponse ? uploadResponse() : Response.json({ Key: url.split('/object/')[1] });
    },
    decode: async (bytes, dimensions) => {
      calls.push({ decode: true, bytes, dimensions });
      if (decodeFailure) throw new Error('inaccessible internal decoder detail');
    },
  });
  return { calls, implementation };
}
const req = (body = valid, headers = {}) => new Request('http://local-test.invalid/upload-recipe-image', {
  method:'POST', body, headers:{ authorization:'Bearer a.b.c', 'content-type':'image/webp', ...headers },
  ...(body instanceof ReadableStream ? { duplex:'half' } : {}),
});

test('auth rejection occurs before the body is read, and before any decoding or upload', async () => {
  const { calls, implementation } = harness({ authResponse: () => new Response(null, {status:401}) });
  const request = req(Buffer.alloc(1000001));
  const response = await implementation(request);
  assert.equal(response.status, 401);
  assert.equal(request.bodyUsed, false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.headers.apikey, config.publishableKey);
});

test('unavailable Auth fails closed and exposes no upstream error', async () => {
  const { calls, implementation } = harness({ authResponse: () => { throw new Error(config.serverKey); } });
  const response = await implementation(req());
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, 'AUTH_UNAVAILABLE');
  assert.equal(calls.length, 1);
});

test('valid token with non-admin role cannot authorize image processing', async () => {
  const { calls, implementation } = harness({ authResponse: () => Response.json({id: config.adminUserId, role:'service_role'}) });
  const response = await implementation(req());
  assert.equal(response.status, 403);
  assert.equal(calls.length, 1);
});

test('declared size over the limit is rejected without reading the stream', async () => {
  const { calls, implementation } = harness();
  const request = req(valid, { 'content-length':'1000001' });
  const response = await implementation(request);
  assert.equal(response.status, 413);
  assert.equal(request.bodyUsed, false);
  assert.equal(calls.length, 1);
});

test('streamed size limit cancels further input without decoding', async () => {
  const { calls, implementation } = harness();
  let cancelled = false;
  let sent = 0;
  const stream = new ReadableStream({ pull(controller) { controller.enqueue(new Uint8Array(250000)); sent++; }, cancel() { cancelled = true; } });
  const response = await implementation(req(stream));
  assert.equal(response.status, 413);
  assert.ok(cancelled);
  assert.ok(sent <= 6);
  assert.equal(calls.length, 1);
});

test('compressed body and inconsistent declared size are rejected', async () => {
  const { calls, implementation } = harness();
  assert.equal((await implementation(req(valid, {'content-encoding':'gzip'}))).status, 415);
  assert.equal((await implementation(req(valid, {'content-length':'1'}))).status, 422);
  assert.equal(calls.length, 2);
});

test('auth, decode and upload run in order, and upload preserves exact bytes', async () => {
  const { calls, implementation } = harness();
  const response = await implementation(req());
  assert.equal(response.status, 200);
  assert.equal(calls.length, 5);
  assert.ok(calls[0].url.endsWith('/auth/v1/user'));
  assert.equal(calls[1].decode, true);
  assert.equal(JSON.parse(calls[2].options.body).p_action, 'claim');
  assert.equal(calls[3].options.headers.get('apikey'), config.serverKey);
  assert.equal(calls[3].options.headers.has('authorization'), false);
  assert.equal(calls[3].options.headers.get('x-upsert'), 'false');
  assert.deepEqual(Buffer.from(calls[3].options.body), valid);
  assert.equal(JSON.parse(calls[4].options.body).p_action, 'complete_upload');
  assert.ok(!JSON.stringify(await response.json()).includes(config.serverKey));
});

test('decoder infrastructure failure returns a safe error and never uploads', async () => {
  const { calls, implementation } = harness({decodeFailure: true});
  const response = await implementation(req());
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.code, 'PROCESSING_FAILED');
  assert.ok(!body.message.includes('internal'));
  assert.equal(calls.length, 2);
});

for (const [label, uploadResponse] of [
  ['network error', () => { throw new Error(config.serverKey); }],
  ['unexpected success response', () => Response.json({ Key: 'wrong/path' })],
  ['upstream failure', () => new Response(config.serverKey, {status:503})],
]) {
  test(`uncertain upload: ${label} does not retry, delete or expose secret`, async () => {
    const { calls, implementation } = harness({ uploadResponse });
    const response = await implementation(req());
    assert.equal(response.status, 502);
    const body = await response.text();
    assert.equal(JSON.parse(body).code, 'UPLOAD_UNCONFIRMED');
    assert.ok(!body.includes(config.serverKey));
    assert.equal(calls.length, 4);
    assert.equal(calls[3].options.method, 'POST');
  });
}

test('a refused path reservation prevents any Storage write', async () => {
  const { calls, implementation } = harness({ rejectAction: 'claim' });
  assert.equal((await implementation(req())).status, 502);
  assert.equal(calls.length, 3);
});

test('unconfirmed metadata never reports successful upload or retries', async () => {
  const { calls, implementation } = harness({ rejectAction: 'complete_upload' });
  assert.equal((await implementation(req())).status, 502);
  assert.equal(calls.length, 5);
});
