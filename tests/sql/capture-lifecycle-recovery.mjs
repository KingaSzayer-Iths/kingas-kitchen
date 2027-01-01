import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gitBin = 'C:/Program Files/Git/usr/bin';
const gpg = join(gitBin, 'gpg.exe');
const gpgconf = join(gitBin, 'gpgconf.exe');
const pinentry = join(gitBin, 'pinentry.exe');
const cygpath = join(gitBin, 'cygpath.exe');
const expected = {
  paths: '4bb98da3e70ef87347908b1261e9668a5245f2b441bdafecc54d761e98928b0b',
  detachments: '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945',
  coordination: '15e66d6053e905a06ad0535b29779f491e958d27bf2ca104dd41fb8f04587cc0',
};
const sha256 = value => createHash('sha256').update(value).digest('hex');
const repository = realpathSync(fileURLToPath(new URL('../..', import.meta.url)));
const limit = 128 * 1024;

function parseExport(text) {
  let result = JSON.parse(text);
  if (Array.isArray(result)) {
    assert.equal(result.length, 1);
    [result] = result;
  }
  if (Object.hasOwn(result, 'recovery_metadata')) result = result.recovery_metadata;
  if (typeof result === 'string') result = JSON.parse(result);
  return result;
}

function verifyExport(result, references = expected) {
  assert.deepEqual(Object.keys(result).sort(), [
    'format', 'read_only', 'session_timezone', 'server_version_num', 'paths', 'detachments', 'coordination',
    'paths_sha256', 'detachments_sha256', 'coordination_sha256', 'matches_sql100',
  ].sort());
  assert.equal(result.format, 'kingas-recipe-image-lifecycle-recovery-v1');
  assert.equal(result.read_only, true);
  assert.equal(result.session_timezone, 'UTC');
  assert.equal(result.server_version_num, 170012);
  assert.equal(result.matches_sql100, true);
  const rows = {};
  for (const table of Object.keys(expected)) {
    assert.equal(typeof result[table], 'string');
    assert.equal(result[`${table}_sha256`], references[table]);
    assert.equal(sha256(result[table]), references[table]);
    rows[table] = JSON.parse(result[table]);
    assert.ok(Array.isArray(rows[table]));
  }
  assert.equal(rows.paths.length, 1);
  assert.equal(rows.detachments.length, 0);
  assert.equal(rows.coordination.length, 1);
  const [path] = rows.paths;
  const [coordination] = rows.coordination;
  assert.deepEqual(Object.keys(path).sort(), ['changed_at','object_id','operation_id','path','state']);
  assert.deepEqual(Object.keys(coordination).sort(), ['id','origin','revision']);
  assert.equal(path.path, 'recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp');
  assert.equal(path.object_id, '1267aaac-2fe8-41e2-8b58-0dd144c194c1');
  assert.equal(path.state, 'deleted');
  assert.match(path.operation_id, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  assert.ok(Number.isFinite(Date.parse(path.changed_at)));
  assert.equal(coordination.id, 1);
  assert.match(coordination.origin, /^https:\/\/[a-zA-Z0-9.-]+(?::[0-9]+)?$/);
  assert.ok(Number.isInteger(coordination.revision));
}

function run(program, args, input) {
  const process = spawnSync(program, args, { input, maxBuffer: limit, windowsHide: true });
  if (process.error || process.status !== 0) throw Error('Process failed');
  return process;
}

function clipboard() {
  const command = '[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string](Get-Clipboard -Raw -ErrorAction Stop)))';
  return Buffer.from(run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command]).stdout.toString().trim(), 'base64');
}

function containedBy(parent, child) {
  const location = relative(parent, child);
  return location === '' || (location !== '..' && !location.startsWith(`..${sep}`) && !isAbsolute(location));
}

function socket(home) {
  return run(gpgconf, [...(home ? ['--homedir', home] : []), '--list-dirs', 'agent-socket']).stdout.toString().trim().replaceAll('\\', '/');
}

const unixPath = path => run(cygpath, ['-u', path]).stdout.toString().trim();
const windowsPath = path => run(cygpath, ['-w', path]).stdout.toString().trim();

function main() {
  let stage = 'PREFLIGHT';
  let home;
  let tempRoot;
  let ownSocket;
  let plaintext;
  let decrypted;
  let copied;
  let pending;
  let final;
  let cipherHash;
  let verified = false;
  try {
    assert.equal(process.argv.length, 3);
    assert.ok(isAbsolute(process.argv[2]));
    const destination = realpathSync(process.argv[2]);
    assert.ok(lstatSync(destination).isDirectory());
    assert.ok(!containedBy(repository, destination));
    assert.ok(!destination.split(/[\\/]/).some(part => part.toLowerCase() === '.git'));
    for (const executable of [gpg, gpgconf, pinentry, cygpath]) assert.ok(existsSync(executable));

    stage = 'SQL100';
    copied = clipboard();
    assert.ok(copied.length > 0 && copied.length <= limit);
    const metadata = parseExport(copied.toString('utf8'));
    verifyExport(metadata);
    // Kanoniska tabelltexter behålls exakt, även för tidsstämplar och heltal.
    plaintext = Buffer.from(JSON.stringify(metadata), 'utf8');
    const plaintextHash = sha256(plaintext);
    console.log('SQL101_REFERENCE_FINGERPRINTS_OK 3/3');
    // Exporten är redan verifierad i minnet. Ett urklippsfel får inte stoppa krypteringen.
    stage = 'CLIPBOARD_REREAD';
    let currentClipboard;
    try {
      currentClipboard = clipboard();
      stage = 'CLIPBOARD_MATCH';
      assert.ok(currentClipboard.equals(copied));
      stage = 'CLIPBOARD_CLEAR';
      run('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-Command', "Set-Clipboard -Value ' ' -ErrorAction Stop"]);
      console.log('SQL101_CLIPBOARD_CLEARED');
    } catch {
      console.log(`SQL101_CLIPBOARD_MANUAL_CLEAR_REQUIRED stage=${stage}`);
    } finally { currentClipboard?.fill(0); }
    copied.fill(0);
    copied = undefined;

    stage = 'ISOLATION';
    tempRoot = realpathSync(tmpdir());
    home = realpathSync(mkdtempSync(join(tempRoot, 'kingas-sql101-gpg-')));
    assert.equal(dirname(home), tempRoot);
    const gpgHome = unixPath(home);
    const expectedSocket = `${gpgHome}/S.gpg-agent`;
    assert.equal(socket(gpgHome).toLowerCase(), expectedSocket.toLowerCase());
    assert.notEqual(socket().toLowerCase(), expectedSocket.toLowerCase());
    ownSocket = expectedSocket;
    writeFileSync(join(home, 'gpg-agent.conf'), `pinentry-program ${unixPath(pinentry)}\n`, { flag: 'wx' });
    const options = ['--no-options', '--homedir', gpgHome, '--no-tty', '--pinentry-mode', 'ask', '--no-symkey-cache', '--status-fd', '2'];

    stage = 'ENCRYPT';
    console.log('Ange den tidigare verifierade backupens lösenfras i GnuPG-dialogen.');
    const encrypted = run(gpg, [...options, '--symmetric', '--cipher-algo', 'AES256', '--compress-algo', 'none', '--output', '-'], plaintext);
    assert.ok(encrypted.stderr.toString().includes('[GNUPG:] END_ENCRYPTION'));
    assert.ok(encrypted.stdout.length > 0);
    const filename = `recipe-image-lifecycle-sql101-${randomUUID()}.gpg`;
    pending = join(destination, `${filename}.pending`);
    final = join(destination, filename);
    writeFileSync(pending, encrypted.stdout, { flag: 'wx' });
    cipherHash = sha256(encrypted.stdout);

    stage = 'DECRYPT_VERIFY';
    const ciphertext = readFileSync(pending);
    assert.equal(sha256(ciphertext), cipherHash);
    console.log('Ange lösenfrasen igen för oberoende dekrypteringskontroll.');
    const result = run(gpg, [...options, '--decrypt', '--output', '-'], ciphertext);
    decrypted = result.stdout;
    const status = result.stderr.toString();
    assert.ok(status.includes('[GNUPG:] DECRYPTION_OKAY') && status.includes('[GNUPG:] GOODMDC') && status.includes('[GNUPG:] END_DECRYPTION'));
    assert.equal(sha256(decrypted), plaintextHash);
    assert.ok(decrypted.equals(plaintext));
    verifyExport(parseExport(decrypted.toString('utf8')));
    assert.ok(!existsSync(final));
    renameSync(pending, final);
    pending = undefined;
    assert.equal(sha256(readFileSync(final)), cipherHash);
    verified = true;
  } catch {
    console.error(`KINGAS_SQL101_RECOVERY_STOPPED stage=${stage}`);
    if (pending && existsSync(pending)) console.error('En krypterad .pending-fil kan finnas kvar. Den är inte godkänd.');
    process.exitCode = 1;
  } finally {
    copied?.fill(0);
    plaintext?.fill(0);
    decrypted?.fill(0);
    if (home) {
      try {
        assert.equal(realpathSync(home), home);
        assert.equal(dirname(home), tempRoot);
        assert.ok(basename(home).startsWith('kingas-sql101-gpg-'));
        if (ownSocket) {
          const gpgHome = unixPath(home);
          assert.equal(socket(gpgHome).toLowerCase(), ownSocket.toLowerCase());
          assert.notEqual(socket().toLowerCase(), ownSocket.toLowerCase());
          run(gpgconf, ['--homedir', gpgHome, '--kill', 'gpg-agent']);
          const socketFile = windowsPath(ownSocket);
          for (let attempt = 0; attempt < 30 && existsSync(socketFile); attempt++) {
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
          }
          assert.ok(!existsSync(socketFile));
        }
        rmSync(home, { recursive: true });
        assert.ok(!existsSync(home));
      } catch {
        console.error('KINGAS_SQL101_LOCAL_CLEANUP_STOPPED');
        process.exitCode = 1;
      }
    }
  }
  if (verified && !process.exitCode) {
    console.log(`Encrypted file: ${basename(final)}`);
    console.log(`Encrypted SHA-256: ${cipherHash}`);
    console.log('KINGAS_SQL101_RECOVERY_OK');
  }
}

function selfTest() {
  const metadata = {
    format: 'kingas-recipe-image-lifecycle-recovery-v1', read_only: true, session_timezone: 'UTC',
    server_version_num: 170012, matches_sql100: true,
    paths: JSON.stringify([{ path: 'recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp', state: 'deleted',
      object_id: '1267aaac-2fe8-41e2-8b58-0dd144c194c1', operation_id: '11111111-1111-4111-8111-111111111111',
      changed_at: '2027-01-01T10:00:00.123456+00:00' }]),
    detachments: '[]', coordination: '[{"id":1,"origin":"https://synthetic.invalid","revision":123}]',
  };
  const references = {};
  for (const table of Object.keys(expected)) {
    references[table] = metadata[`${table}_sha256`] = sha256(metadata[table]);
  }
  verifyExport(parseExport(JSON.stringify([{ recovery_metadata: metadata }])), references);
  verifyExport(parseExport(JSON.stringify([{ recovery_metadata: JSON.stringify(metadata) }])), references);
  assert.throws(() => verifyExport({ ...metadata, paths: metadata.paths.replace('.123456', '.123457') }, references));
  assert.throws(() => verifyExport({ ...metadata, matches_sql100: false }, references));
  assert.throws(() => verifyExport(metadata));
  console.log('KINGAS_SQL101_SYNTHETIC_VALIDATION_OK 5/5');
}

if (process.argv.length === 3 && process.argv[2] === '--self-test') selfTest();
else main();
