import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const hashes = {
  'upload-recipe-image/index.ts': 'b8adf7e1992c9abe77c48eca801c841cf7d616bdbe6eedc96921fde7ec029685',
  'upload-recipe-image/handler.ts': 'aa6def67f6e875a83416ae42c5ffcf25942923447d91356a7cc6a6212f4754a3',
  'upload-recipe-image/webp.ts': 'edd988ec723c6267b59255f81e4debb114c5e0bd2dcc95940f1166391500c056',
  'upload-recipe-image/decoder.ts': 'f3244233936c86c6c89858768e3c4c614442ada34c23ce4e6eaeb2562b5f95ee',
  'upload-recipe-image/vendor/magick.js': 'fb1e8bf6e29d0abc5ef2a8c2f48375c7ccbba28aab5b023fdea10e972be04688',
  'upload-recipe-image/vendor/magick.wasm': 'c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157',
  'upload-recipe-image/vendor/magick.d.ts': 'ee0e8ea7ac50c998ce1488565f63c144184538b491943d7b9a05228c5f82d986',
  'upload-recipe-image/vendor/LICENSE': 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30',
  'upload-recipe-image/vendor/NOTICE': '4f7c50cb112f291af221ec162181e10965aa958f72cac589100de880a7ab44da',
  'manage-recipe-images/index.ts': '3a83a1e99a3c2b200eda37f0fbbbab02836a05a6fbff310f38f59013dd1e204e',
  'manage-recipe-images/handler.ts': '70ff421313f5e5416dffe122fa5498bee4cd64452d3ee03401cde8776ef4fab3',
};
const upload = 'upload-recipe-image';
const manage = 'manage-recipe-images';
const sha = value => createHash('sha256').update(value).digest('hex');
const fileHash = file => sha(readFileSync(file));

function stagedFiles(root, directory = root) {
  return readdirSync(directory).flatMap(name => {
    const path = join(directory, name);
    const metadata = lstatSync(path);
    assert.ok(!metadata.isSymbolicLink());
    if (metadata.isDirectory()) return stagedFiles(root, path);
    assert.ok(metadata.isFile());
    return [relative(root, path).replaceAll('\\', '/')];
  });
}

export function verifyPackage(packageRoot) {
  const root = realpathSync(packageRoot);
  assert.equal(dirname(root), realpathSync(tmpdir()));
  assert.match(basename(root), /^kingas-3d4-package-/);
  const stage = join(root, 'stage');
  const functions = join(stage, 'supabase', 'functions');
  assert.deepEqual(stagedFiles(functions).sort(), Object.keys(hashes).sort());
  for (const [file, hash] of Object.entries(hashes)) {
    assert.equal(fileHash(join(functions, file)), hash);
    if (!file.includes('/vendor/')) assert.equal(fileHash(join('supabase', 'functions', file)), hash);
  }
  assert.equal(fileHash(join(stage,'supabase/config.toml')), 'f8c974f8b910d9b556e83fa3144ff8d5902a46dcbf2324feb2c232ed1158a6d3');
  assert.equal(fileHash('supabase/storage/recipe-images-config.toml.example'), fileHash(join(stage,'supabase/config.toml')));
  assert.equal(fileHash(join(stage,'upload.eszip')), 'c6ae6b03c6b3351976b522690a33cde99653a45b8eee887fc98975d722746914');
  assert.equal(fileHash(join(stage,'manage.eszip')), '25a4d99889f6faf3771b0b44fc7cfb790545e867924c1b99ed5a7fcf3cdfd99a');
  const cli = join(root, 'cli/node_modules/@supabase/cli-windows-x64/bin/supabase.exe');
  assert.equal(fileHash(cli), 'cf20a6e8c502944451ad089d6a890a09061da134eb08bf349a03f517646a28d9');
  return { stage, cli };
}

export function verifyFunctionInventory(rows, phase, previousId) {
  if (!Array.isArray(rows) || rows.length !== (phase === 'final' ? 2 : 1)) return false;
  const uploader = rows.find(row => row?.slug === upload);
  if (!uploader || typeof uploader.id !== 'string' || !uploader.id || uploader.name !== upload || uploader.status !== 'ACTIVE' ||
      uploader.verify_jwt !== true || uploader.version !== (phase === 'before' ? 1 : 2) ||
      (phase !== 'before' && uploader.id !== previousId)) return false;
  if (phase === 'final') {
    const manager = rows.find(row => row?.slug === manage);
    if (!manager || typeof manager.id !== 'string' || !manager.id || manager.id === uploader.id || manager.name !== manage ||
        manager.status !== 'ACTIVE' || manager.version !== 1 || manager.verify_jwt !== true) return false;
  }
  return uploader.id;
}

async function install(packageRoot, origin, originHash, token) {
  let phase = 'LOCAL_PACKAGE';
  let attempts = 0;
  try {
    const {stage, cli} = verifyPackage(packageRoot);
    phase = 'ORIGIN';
    if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(origin) || sha(origin) !== originHash) throw Error();
    const ref = new URL(origin).hostname.split('.')[0];
    phase = 'PAT_FORMAT';
    if (!/^sbp_[A-Za-z0-9_-]+$/.test(token) || token.length > 8192) throw Error();
    const getInventory = async () => {
      const response = await fetch(`https://api.supabase.com/v1/projects/${ref}/functions`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000),
      });
      if (response.status !== 200) { console.log(`MANAGEMENT_HTTP=${response.status}`); throw Error(); }
      return response.json();
    };
    const deploy = name => {
      attempts++;
      console.log(`DEPLOY_ATTEMPT=${name}`);
      execFileSync(cli, ['functions','deploy',name,`--remote=${ref}`,'--workdir',stage,'--yes'], {
        cwd: stage, windowsHide: true, timeout: 300000, stdio: ['ignore','pipe','pipe'],
        env: { ...process.env, SUPABASE_ACCESS_TOKEN: token, SUPABASE_TELEMETRY_DISABLED: '1' },
      });
    };
    phase = 'PRECHECK';
    const before = verifyFunctionInventory(await getInventory(), 'before');
    if (!before) throw Error();
    console.log('PRECHECK_OK upload-version=1 jwt=true management-absent');
    phase = 'UPLOAD_DEPLOY';
    deploy(upload);
    phase = 'UPLOAD_METADATA';
    if (!verifyFunctionInventory(await getInventory(), 'upload', before)) throw Error();
    console.log('UPLOAD_DEPLOY_OK version=2 jwt=true');
    phase = 'MANAGE_DEPLOY';
    deploy(manage);
    phase = 'FINAL_METADATA';
    if (!verifyFunctionInventory(await getInventory(), 'final', before)) throw Error();
    console.log('MANAGE_DEPLOY_OK version=1 jwt=true');
    console.log('KINGAS_LIFECYCLE_FUNCTIONS_DEPLOY_OK');
  } catch (error) {
    // Rå CLI-utdata och HTTP-svar kan innehålla känslig information.
    if (typeof error?.status === 'number') console.log(`CLI_EXIT=${error.status}`);
    console.log(`KINGAS_LIFECYCLE_FUNCTIONS_DEPLOY_STOPPED stage=${phase} attempts=${attempts}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[3] === '--verify-only') {
    try { verifyPackage(process.argv[2]); console.log('KINGAS_LIFECYCLE_DEPLOY_PACKAGE_OK'); }
    catch { console.log('KINGAS_LIFECYCLE_DEPLOY_PACKAGE_STOPPED'); process.exitCode = 1; }
  } else if (process.argv[5] === '--approved-installation') {
    const token = readFileSync(0,'utf8').trim();
    await install(process.argv[2],process.argv[3],process.argv[4],token);
  } else {
    console.log('KINGAS_LIFECYCLE_FUNCTIONS_DEPLOY_STOPPED stage=APPROVAL');
    process.exitCode = 1;
  }
}
