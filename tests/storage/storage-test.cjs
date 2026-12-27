const assert = require('node:assert/strict');
const { randomUUID, createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const origin = 'http://127.0.0.1:5000';
const authOrigin = 'http://auth:9999';
const bucket = 'recipe-images';
const identityPath = '/tmp/kingas-storage-identities.json';
const anon = process.env.ANON_KEY;
const service = process.env.SERVICE_KEY;
assert.ok(anon && service && anon !== service);

async function request(base, path, { token, method = 'GET', body, type, headers = {} } = {}) {
    const url = new URL(path, base);
    assert.equal(url.origin, base);
    const response = await fetch(url, {
        method,
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(type ? { 'Content-Type': type } : {}), ...headers },
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
    });
    const bytes = Buffer.from(await response.arrayBuffer());
    let json;
    try { json = JSON.parse(bytes.toString('utf8')); } catch {}
    return { status: response.status, ok: response.ok, bytes, json, headers: response.headers };
}
const jsonRequest = (base, path, token, body, method = 'POST') => request(base, path, { token, method, body: JSON.stringify(body), type: 'application/json' });
const api = (path, options) => request(origin, path, options);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const key = () => `recipes/${randomUUID()}.webp`;
const objectPath = name => `/object/${bucket}/${name}`;
const publicPath = name => `/object/public/${bucket}/${name}`;
const upload = (token, name, bytes, type = 'image/webp', method = 'POST', upsert = false) => api(objectPath(name), { token, method, body: bytes, type, headers: { 'x-upsert': String(upsert) } });
const list = token => jsonRequest(origin, `/object/list/${bucket}`, token, { prefix: 'recipes', limit: 100 });
const exists = async name => (await api(publicPath(name))).ok;
const denied = response => assert.ok([400, 401, 403, 404, 409, 413, 415, 422].includes(response.status), `Unexpected denial status ${response.status}`);

async function createUser(label) {
    const body = { email: `${label}-${randomUUID()}@example.invalid`, password: `Test-${randomUUID()}-A1!` };
    const signup = await jsonRequest(authOrigin, '/signup', null, body);
    assert.ok(signup.ok, `Synthetic signup failed: ${signup.status}`);
    const login = await jsonRequest(authOrigin, '/token?grant_type=password', null, body);
    assert.ok(login.ok, `Synthetic login failed: ${login.status}`);
    const { user, access_token: token } = login.json;
    assert.match(user.id, /^[0-9a-f-]{36}$/);
    assert.equal(JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).role, 'authenticated');
    return { id: user.id, token };
}

async function setup() {
    for (const [base, path] of [[origin, '/status'], [authOrigin, '/health']]) {
        let ready = false;
        for (let attempt = 0; attempt < 60; attempt++) {
            try { if ((await request(base, path)).ok) { ready = true; break; } } catch {}
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
        assert.ok(ready, `Local service unavailable: ${base}`);
    }
    const admin = await createUser('admin');
    const regular = await createUser('regular');
    assert.notEqual(admin.id, regular.id);
    const createBucket = await jsonRequest(origin, '/bucket', service, { id: bucket, name: bucket, public: true, file_size_limit: 1000000, allowed_mime_types: ['image/webp'] });
    assert.ok(createBucket.ok, `Bucket setup failed: ${createBucket.status}`);
    const inspect = await api(`/bucket/${bucket}`, { token: service });
    assert.ok(inspect.ok);
    assert.equal(inspect.json.public, true);
    assert.equal(Number(inspect.json.file_size_limit), 1000000);
    assert.deepEqual(inspect.json.allowed_mime_types, ['image/webp']);
    writeFileSync(identityPath, JSON.stringify({ admin, regular }), { mode: 0o600, flag: 'wx' });
    console.log(`TEST_ADMIN_ID=${admin.id}`);
    console.log('SYNTHETIC_AUTH_AND_BUCKET_OK');
}

// Enfärgade, syntetiska WebP-bilder med enkel förlustfri VP8L-kodning.
function webp(width, height) {
    const bits = [];
    const put = (value, count) => { for (let i = 0; i < count; i++) bits.push((value >>> i) & 1); };
    put(width - 1, 14); put(height - 1, 14); put(0, 1); put(0, 3);
    put(0, 1); put(0, 1); put(0, 1);
    for (const symbol of [0, 0, 0, 255, 0]) {
        put(1, 1); put(0, 1); put(symbol > 1 ? 1 : 0, 1); put(symbol, symbol > 1 ? 8 : 1);
    }
    const payload = Buffer.alloc(1 + Math.ceil(bits.length / 8));
    payload[0] = 0x2f;
    bits.forEach((value, i) => { payload[1 + (i >> 3)] |= value << (i & 7); });
    return riff([chunk('VP8L', payload)]);
}
function chunk(name, data) {
    const header = Buffer.alloc(8);
    header.write(name, 0, 'ascii'); header.writeUInt32LE(data.length, 4);
    return Buffer.concat([header, data, Buffer.alloc(data.length % 2)]);
}
function riff(chunks) {
    const body = Buffer.concat([Buffer.from('WEBP'), ...chunks]);
    const header = Buffer.alloc(8);
    header.write('RIFF'); header.writeUInt32LE(body.length, 4);
    return Buffer.concat([header, body]);
}
function paddedImage(image, size) {
    const padding = size - image.length - 8;
    assert.ok(padding >= 0 && padding % 2 === 0);
    return riff([image.subarray(12), chunk('JUNK', Buffer.alloc(padding))]);
}
function metadataImage() {
    const extended = Buffer.alloc(10); extended[0] = 0x08; // EXIF flag
    const exif = Buffer.from('49492a0008000000010012010300010000000100000000000000', 'hex');
    return riff([chunk('VP8X', extended), webp(1, 1).subarray(12), chunk('EXIF', exif)]);
}

async function verify() {
    const { admin, regular } = JSON.parse(readFileSync(identityPath, 'utf8'));
    const valid = webp(1, 1);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=', 'base64');
    const jpeg = readFileSync('/tmp/kingas-storage-test.jpg');
    const main = key();
    const outcomes = [];
    async function test(name, fn) { try { await fn(); outcomes.push({name, ok:true}); console.log(`PASS ${name}`); } catch (error) { outcomes.push({name, ok:false, message:error.message}); console.log(`FAIL ${name}: ${error.message}`); } }
    async function rejectedUpload(token, name, bytes = valid, type = 'image/webp') { denied(await upload(token, name, bytes, type)); assert.equal(await exists(name), false); }
    await test('admin_upload', async () => { const result = await upload(admin.token, main, valid); assert.ok(result.ok, `HTTP ${result.status}`); });
    assert.equal(await exists(main), true, 'Required reference image missing');
    await test('public_get', async () => { const result = await api(publicPath(main)); assert.ok(result.ok); assert.equal(sha(result.bytes), sha(valid)); assert.equal(result.headers.get('content-type').split(';')[0], 'image/webp'); });
    for (const [label, token] of [['anonymous', anon], ['regular', regular.token]]) {
        await test(`${label}_list`, async () => { const result = await list(token); if (result.ok) assert.deepEqual(result.json, []); else denied(result); });
        await test(`${label}_upload`, () => rejectedUpload(token, key()));
    }
    await test('admin_list', async () => { const result = await list(admin.token); assert.ok(result.ok); assert.ok(result.json.some(object => object.name === main.split('/')[1])); });
    await test('wrong_path', () => rejectedUpload(admin.token, `wrong/${randomUUID()}.webp`));
    await test('wrong_extension', () => rejectedUpload(admin.token, `recipes/${randomUUID()}.png`));
    await test('non_uuid_path', () => rejectedUpload(admin.token, 'recipes/not-a-uuid.webp'));
    await test('jpeg_mime', () => rejectedUpload(admin.token, key(), jpeg, 'image/jpeg'));
    await test('png_mime', () => rejectedUpload(admin.token, key(), png, 'image/png'));
    await test('size_limit_1000000', async () => { const bytes = paddedImage(valid, 1000000); const name = key(); const result = await upload(admin.token, name, bytes); assert.ok(result.ok, `HTTP ${result.status}`); const fresh = await api(publicPath(name)); assert.equal(fresh.bytes.length, 1000000); assert.equal(sha(fresh.bytes), sha(bytes)); });
    await test('size_limit_1000002', () => rejectedUpload(admin.token, key(), paddedImage(valid, 1000002)));
    await test('overwrite_post', async () => { denied(await upload(admin.token, main, webp(2, 2))); });
    await test('overwrite_upsert', async () => { denied(await upload(admin.token, main, webp(2, 2), 'image/webp', 'POST', true)); });
    await test('overwrite_put', async () => { denied(await upload(admin.token, main, webp(2, 2), 'image/webp', 'PUT')); });
    for (const [label, token] of [['anonymous', anon], ['regular', regular.token], ['admin', admin.token]]) {
        await test(`${label}_delete`, async () => { const result = await jsonRequest(origin, `/object/${bucket}`, token, { prefixes: [main] }, 'DELETE'); if (result.ok) assert.deepEqual(result.json, []); else denied(result); assert.equal(await exists(main), true); });
    }
    await test('move_denied', async () => { const destination = key(); denied(await jsonRequest(origin, '/object/move', admin.token, { bucketId: bucket, sourceKey: main, destinationKey: destination })); assert.equal(await exists(main), true); assert.equal(await exists(destination), false); });
    await test('copy_invalid_path_denied', async () => { const destination = 'wrong/copied.webp'; denied(await jsonRequest(origin, '/object/copy', admin.token, { bucketId: bucket, sourceKey: main, destinationKey: destination })); assert.equal(await exists(destination), false); });
    await test('copy_overwrite_denied', async () => { denied(await jsonRequest(origin, '/object/copy', admin.token, { bucketId: bucket, sourceKey: main, destinationKey: main })); });
    for (const [label, token] of [['anonymous', anon], ['regular', regular.token]]) {
        await test(`${label}_sign_upload_denied`, async () => { denied(await jsonRequest(origin, `/object/upload/sign/${bucket}/${key()}`, token, {})); });
    }
    await test('admin_sign_invalid_path_denied', async () => { denied(await jsonRequest(origin, `/object/upload/sign/${bucket}/wrong/sign.webp`, admin.token, {})); });
    await test('admin_sign_overwrite_denied', async () => { const result = await api(`/object/upload/sign/${bucket}/${main}`, { token: admin.token, method: 'POST', body: '{}', type: 'application/json', headers: { 'x-upsert':'true' } }); denied(result); });
    const probes = [];
    for (const [name, bytes] of [['text_as_webp', Buffer.from('Synthetic text, not an image')], ['jpeg_as_webp', jpeg], ['truncated_webp', valid.subarray(0, 15)], ['oversized_dimensions', webp(1601, 1)], ['exif_metadata', metadataImage()]]) {
        const path = key();
        const result = await upload(admin.token, path, bytes);
        if (result.ok) { const fresh = await api(publicPath(path)); assert.ok(fresh.ok); assert.equal(sha(fresh.bytes), sha(bytes)); }
        else { denied(result); assert.equal(await exists(path), false); }
        probes.push({ name, accepted:result.ok, http:result.status });
        console.log(`PROBE ${name} accepted=${result.ok} HTTP=${result.status}`);
    }
    await test('original_image_preserved', async () => { const result = await api(publicPath(main)); assert.ok(result.ok); assert.equal(sha(result.bytes), sha(valid)); });
    console.log(JSON.stringify({ tests:outcomes, probes }));
    assert.ok(outcomes.every(test => test.ok), 'Policy verification failed');
    console.log('KINGAS_STORAGE_POLICY_TESTS_OK');
}

(process.argv[2] === 'setup' ? setup() : verify()).catch(error => { console.error(error.message); process.exitCode = 1; });
