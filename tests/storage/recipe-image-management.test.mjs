import assert from 'node:assert/strict';
import test from 'node:test';
import { createManagementHandler } from '../../supabase/functions/manage-recipe-images/handler.ts';

const config = { supabaseUrl: 'http://local.invalid', publishableKey: 'synthetic-public', serverKey: 'synthetic-secret', adminUserId: '00000000-0000-4000-8000-000000000001', allowedOrigins: ['http://localhost:5174'] };
const objectId = '00000000-0000-4000-8000-000000000002';
const operationId = '00000000-0000-4000-8000-000000000003';
const path = 'recipes/00000000-0000-4000-8000-000000000004.webp';

function harness({ reject, deleteResult, unauthorized } = {}) {
  const calls = [];
  const handler = createManagementHandler(config, async (url, options) => {
    if (url.endsWith('/auth/v1/user')) {
      calls.push('auth');
      return unauthorized ? new Response(null, { status: 401 }) : Response.json({ id: config.adminUserId, role: 'authenticated' });
    }
    if (url.endsWith('/rpc/recipe_image_manage')) {
      const { p_action, p_payload } = JSON.parse(options.body);
      calls.push(p_action);
      if (['reserve', 'resume', 'begin_delete', 'finish_delete'].includes(p_action)) assert.equal(p_payload.path, path);
      if (['begin_delete', 'finish_delete'].includes(p_action)) assert.equal(p_payload.operationId, operationId);
      return Response.json({ ok: p_action !== reject, operationId, deleted: true });
    }
    assert.equal(url, `${config.supabaseUrl}/storage/v1/object/recipe-images`);
    assert.equal(options.method, 'DELETE');
    assert.deepEqual(JSON.parse(options.body), { prefixes: [path] });
    calls.push('delete');
    return deleteResult ? deleteResult() : Response.json([{ name: path, id: objectId }]);
  });
  const call = (action, extra = {}) => handler(new Request('http://local.invalid/manage', { method: 'POST', headers: { authorization: 'Bearer a.b.c', 'content-type': 'application/json' }, body: JSON.stringify({ action, path, objectId, ...extra }) }));
  return { calls, call };
}

for (const [label, options, expected, status] of [
  ['unauthenticated', { unauthorized: true }, ['auth'], 401],
  ['reservation denied', { reject: 'reserve' }, ['auth', 'reserve'], 409],
  ['identity check denied', { reject: 'begin_delete' }, ['auth', 'reserve', 'begin_delete'], 409],
  ['uncertain delete', { deleteResult: () => { throw Error('timeout'); } }, ['auth', 'reserve', 'begin_delete', 'delete'], 502],
  ['wrong identity', { deleteResult: () => Response.json([{ name: path, id: operationId }]) }, ['auth', 'reserve', 'begin_delete', 'delete'], 502],
  ['unconfirmed final state', { reject: 'finish_delete' }, ['auth', 'reserve', 'begin_delete', 'delete', 'finish_delete'], 502],
  ['verified deletion', {}, ['auth', 'reserve', 'begin_delete', 'delete', 'finish_delete'], 200],
]) test(label, async () => {
  const { calls, call } = harness(options);
  assert.equal((await call('remove')).status, status);
  assert.deepEqual(calls, expected);
});

test('reconciliation uses no physical delete', async () => {
  const { calls, call } = harness();
  assert.equal((await call('reconcile')).status, 200);
  assert.deepEqual(calls, ['auth', 'reconcile']);
});

test('explicit resume has a fresh identity check and one delete', async () => {
  const { calls, call } = harness();
  assert.equal((await call('resume')).status, 200);
  assert.deepEqual(calls, ['auth', 'resume', 'begin_delete', 'delete', 'finish_delete']);
});

test('untrusted path and internal action are rejected before RPC', async () => {
  const { calls, call } = harness();
  assert.equal((await call('remove', { path: '../other.webp' })).status, 400);
  assert.equal((await call('claim')).status, 400);
  assert.deepEqual(calls, ['auth', 'auth']);
});
