const assert = require('node:assert/strict');
const { createHash, createHmac, randomUUID } = require('node:crypto');
const { readFileSync } = require('node:fs');

const storage = 'http://127.0.0.1:5000';
const edge = 'http://edge:9000';
const bucket = 'recipe-images';
const { admin, regular } = JSON.parse(readFileSync('/tmp/kingas-storage-identities.json', 'utf8'));
const anon = process.env.ANON_KEY;
const service = process.env.SERVICE_KEY;
const fixtures = JSON.parse(readFileSync('/tmp/kingas-regression-fixtures/manifest.json', 'utf8'));
const results = [];
const saved = [];
const imageKey = () => `recipes/${randomUUID()}.webp`;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const fixtureBytes = fixture => {
  const bytes = readFileSync(`/tmp/kingas-regression-fixtures/${fixture.name}.bin`);
  assert.equal(sha(bytes), fixture.sha256);
  return bytes;
};
const small = fixtureBytes(fixtures.find(fixture => fixture.name === 'small'));
const denied = response => assert.ok([400, 401, 403, 404, 409, 413, 415, 422].includes(response.status), `Unexpected denial HTTP ${response.status}`);

async function request(base, path, { token, method = 'GET', body, type, headers = {}, duplex } = {}) {
  const url = new URL(path, base);
  assert.equal(url.origin, base);
  const response = await fetch(url, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(type ? { 'Content-Type': type } : {}), ...headers },
    body, duplex, redirect: 'error', signal: AbortSignal.timeout(30_000),
  });
  const bytes = Buffer.from(await response.arrayBuffer());
  let json;
  try { json = JSON.parse(bytes.toString('utf8')); } catch { /* Binärt bildsvar. */ }
  if (base === edge && path === '/upload-recipe-image') {
    const text = bytes.toString('utf8');
    for (const secret of [anon, service, admin.token, regular.token]) assert.ok(secret && !text.includes(secret), 'Credential exposed in response');
  }
  return { status: response.status, ok: response.ok, bytes, json, headers: response.headers };
}
const jsonRequest = (path, token, body, method = 'POST') => request(storage, path, { token, method, body: JSON.stringify(body), type: 'application/json' });
const send = (token, bytes, options = {}) => request(edge, '/upload-recipe-image', { token, method: 'POST', body: bytes, type: 'image/webp', ...options });
const upload = (token, name, bytes = small, method = 'POST', upsert = false) => request(storage, `/object/${bucket}/${name}`, { token, method, body: bytes, type: 'image/webp', headers: { 'x-upsert': String(upsert) } });
const publicGet = name => request(storage, `/object/public/${bucket}/${name}`);
const list = token => jsonRequest(`/object/list/${bucket}`, token, { prefix: 'recipes', limit: 100 });
const reject = (result, code, status) => {
  assert.equal(result.status, status, `Expected ${code}; got ${result.json?.code || result.status}`);
  assert.equal(result.json?.ok, false);
  assert.equal(result.json?.code, code);
  assert.equal(typeof result.json?.message, 'string');
};

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, ok: false });
    console.log(`FAIL ${name}: ${error.message}`);
    throw new Error('Regression failed; stop and preserve test state');
  }
}

function expiredToken() {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: admin.id, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) - 60 })).toString('base64url');
  const signature = createHmac('sha256', process.env.AUTH_JWT_SECRET).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

async function verify() {
  await test('missing_token_before_validation', async () => reject(await send(undefined, Buffer.from('not an image')), 'UNAUTHORIZED', 401));
  await test('invalid_token_before_validation', async () => reject(await send('invalid', small), 'UNAUTHORIZED', 401));
  await test('forged_token', async () => reject(await send(admin.token.replace(/\.[^.]+$/, '.invalid'), small), 'UNAUTHORIZED', 401));
  await test('expired_token', async () => reject(await send(expiredToken(), small), 'UNAUTHORIZED', 401));
  await test('anon_token', async () => reject(await send(anon, small), 'UNAUTHORIZED', 401));
  await test('regular_user_before_validation', async () => reject(await send(regular.token, Buffer.alloc(1000001)), 'FORBIDDEN', 403));
  await test('spoofed_admin_header', async () => reject(await send(regular.token, small, { headers: { 'x-admin-user': admin.id } }), 'FORBIDDEN', 403));
  await test('wrong_method', async () => reject(await request(edge, '/upload-recipe-image', { token: admin.token }), 'METHOD_NOT_ALLOWED', 405));
  await test('allowed_origin_preflight', async () => {
    const result = await request(edge, '/upload-recipe-image', { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'POST' } });
    assert.equal(result.status, 204);
    assert.equal(result.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  });
  await test('disallowed_origin_preflight', async () => reject(await request(edge, '/upload-recipe-image', { method: 'OPTIONS', headers: { Origin: 'https://example.invalid' } }), 'FORBIDDEN_ORIGIN', 403));
  await test('disallowed_origin_post', async () => reject(await send(admin.token, small, { headers: { Origin: 'https://example.invalid' } }), 'FORBIDDEN_ORIGIN', 403));
  await test('declared_wrong_mime', async () => reject(await send(admin.token, small, { type: 'image/jpeg' }), 'INVALID_CONTENT_TYPE', 415));

  for (const fixture of fixtures) {
    const bytes = fixtureBytes(fixture);
    await test(`function_${fixture.name}`, async () => {
      const result = await send(admin.token, bytes, { headers: { Origin: 'http://localhost:5173' } });
      if (fixture.expected !== 'ok') {
        reject(result, fixture.expected.toUpperCase(), fixture.expected === 'size' ? 413 : 422);
        return;
      }
      assert.equal(result.status, 200, `HTTP ${result.status}, code ${result.json?.code}`);
      assert.equal(result.json.ok, true);
      assert.match(result.json.path, /^recipes\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/);
      assert.equal(result.json.imageUrl, `${edge}/storage/v1/object/public/${bucket}/${result.json.path}`);
      assert.deepEqual([result.json.width, result.json.height], fixture.dimensions);
      assert.equal(result.json.size, bytes.length);
      assert.ok(!saved.some(item => item.path === result.json.path));
      const fresh = await publicGet(result.json.path);
      assert.ok(fresh.ok);
      assert.equal(sha(fresh.bytes), fixture.sha256);
      const viaGateway = await request(edge, new URL(result.json.imageUrl).pathname);
      assert.ok(viaGateway.ok);
      assert.equal(sha(viaGateway.bytes), fixture.sha256);
      saved.push({ path: result.json.path, sha256: fixture.sha256 });
    });
  }

  await test('chunked_body_one_byte_over_limit', async () => {
    let remaining = 1000001;
    const body = new ReadableStream({ pull(controller) {
      const length = Math.min(64000, remaining);
      if (length === 0) { controller.close(); return; }
      controller.enqueue(new Uint8Array(length));
      remaining -= length;
    } });
    reject(await send(admin.token, body, { duplex: 'half' }), 'SIZE', 413);
  });

  const main = saved[0].path;
  for (const [label, token] of [['anonymous', anon], ['regular', regular.token], ['admin', admin.token]]) {
    await test(`${label}_direct_upload`, async () => { const name = imageKey(); denied(await upload(token, name)); assert.equal((await publicGet(name)).ok, false); });
    await test(`${label}_overwrite_upsert`, async () => denied(await upload(token, main, small, 'POST', true)));
    await test(`${label}_overwrite_put`, async () => denied(await upload(token, main, small, 'PUT')));
    await test(`${label}_delete`, async () => {
      const result = await jsonRequest(`/object/${bucket}`, token, { prefixes: [main] }, 'DELETE');
      if (result.ok) assert.deepEqual(result.json, []); else denied(result);
      assert.ok((await publicGet(main)).ok);
    });
    await test(`${label}_sign_upload`, async () => denied(await jsonRequest(`/object/upload/sign/${bucket}/${imageKey()}`, token, {})));
    await test(`${label}_sign_overwrite`, async () => denied(await request(storage, `/object/upload/sign/${bucket}/${main}`, { token, method: 'POST', body: '{}', type: 'application/json', headers: { 'x-upsert': 'true' } })));
    await test(`${label}_list`, async () => {
      const result = await list(token);
      if (label === 'admin') {
        assert.ok(result.ok);
        assert.deepEqual(result.json.map(object => object.name).sort(), saved.map(item => item.path.split('/')[1]).sort());
      } else if (result.ok) assert.deepEqual(result.json, []); else denied(result);
    });
  }
  await test('admin_direct_invalid_path', async () => denied(await upload(admin.token, 'wrong/object.webp')));
  await test('admin_direct_wrong_mime', async () => denied(await request(storage, `/object/${bucket}/${imageKey()}`, { token: admin.token, method: 'POST', type: 'image/jpeg', body: small })));
  await test('admin_direct_size_limit', async () => denied(await upload(admin.token, imageKey(), Buffer.alloc(1000001))));
  await test('admin_overwrite_plain_post', async () => denied(await upload(admin.token, main)));
  await test('admin_copy_valid_destination', async () => {
    const destination = imageKey();
    denied(await jsonRequest('/object/copy', admin.token, { bucketId: bucket, sourceKey: main, destinationKey: destination }));
    assert.equal((await publicGet(destination)).ok, false);
  });
  await test('admin_move_valid_destination', async () => {
    const destination = imageKey();
    denied(await jsonRequest('/object/move', admin.token, { bucketId: bucket, sourceKey: main, destinationKey: destination }));
    assert.equal((await publicGet(destination)).ok, false);
  });
  await test('admin_resumable_upload', async () => {
    const metadata = [['bucketName', bucket], ['objectName', imageKey()], ['contentType', 'image/webp']].map(([key,value]) => `${key} ${Buffer.from(value).toString('base64')}`).join(',');
    denied(await request(storage, '/upload/resumable', { token: admin.token, method: 'POST', headers: { 'Tus-Resumable':'1.0.0', 'Upload-Length':String(small.length), 'Upload-Metadata':metadata } }));
  });
  await test('admin_bucket_configuration_denied', async () => {
    denied(await jsonRequest(`/bucket/${bucket}`, admin.token, { public: false, file_size_limit: 50000000 }, 'PUT'));
    const result = await request(storage, `/bucket/${bucket}`, { token: service });
    assert.ok(result.ok);
    assert.equal(result.json.public, true);
    assert.equal(Number(result.json.file_size_limit), 1000000);
    assert.deepEqual(result.json.allowed_mime_types, ['image/webp']);
  });
  await test('storage_rejects_wrong_mime_even_for_server_key', async () => {
    const name = imageKey();
    denied(await request(storage, `/object/${bucket}/${name}`, { token: service, method: 'POST', type: 'image/jpeg', body: fixtureBytes(fixtures.find(fixture => fixture.name === 'jpeg')) }));
    assert.equal((await publicGet(name)).ok, false);
  });
  await test('storage_rejects_oversize_even_for_server_key', async () => {
    const name = imageKey();
    denied(await upload(service, name, fixtureBytes(fixtures.find(fixture => fixture.name === 'over_limit'))));
    assert.equal((await publicGet(name)).ok, false);
  });
  await test('all_persisted_bytes_and_objects_match', async () => {
    for (const item of saved) assert.equal(sha((await publicGet(item.path)).bytes), item.sha256);
    const result = await list(service);
    assert.ok(result.ok);
    assert.deepEqual(result.json.map(object => object.name).sort(), saved.map(item => item.path.split('/')[1]).sort());
  });
}

verify().then(() => {
  console.log(JSON.stringify({ tests: results, saved: saved.length }));
  console.log('KINGAS_UPLOAD_REGRESSION_OK');
}).catch(error => { console.log(JSON.stringify({ tests: results, saved: saved.length })); console.error(error.message); process.exitCode = 1; });
