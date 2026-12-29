import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { basename, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const root = realpathSync(process.argv[2]);
assert.equal(dirname(root), realpathSync(tmpdir()));
assert.match(basename(root), /^kingas-3d4-package-/);
const docker = 'C:/Program Files/Docker/Docker/resources/bin/docker.exe';
const image = 'sha256:ef80da64df184e96668d96b89b3ad6c70bae49b2f162bd7d24177fb662e0f093';
const label = `kingas-3d4-bundle-${randomUUID().slice(0, 12)}`;
const run = (exe, args, cwd) => execFileSync(exe, args, { cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024, env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1' } }).trim();
const d = args => run(docker, args);
const sha = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const stage = join(root, 'stage');
const service = join(root, 'service');
const files = ['upload-recipe-image/index.ts','upload-recipe-image/handler.ts','upload-recipe-image/webp.ts','upload-recipe-image/decoder.ts','manage-recipe-images/index.ts','manage-recipe-images/handler.ts'];
const vendor = 'upload-recipe-image/vendor/';
const artifacts = [
  ['dist/index.js','magick.js','fb1e8bf6e29d0abc5ef2a8c2f48375c7ccbba28aab5b023fdea10e972be04688'],
  ['dist/x86/magick.wasm','magick.wasm','c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157'],
  ['LICENSE','LICENSE','cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30'],
  ['NOTICE','NOTICE','4f7c50cb112f291af221ec162181e10965aa958f72cac589100de880a7ab44da'],
];
const transfer = (source, target) => { mkdirSync(dirname(target), { recursive: true }); copyFileSync(source, target); assert.equal(sha(target), sha(source)); };
assert.equal(d(['image','inspect',image,'--format','{{.Id}} {{.Os}} {{.Architecture}}']),image+' linux amd64');
for (const file of files) transfer(join('supabase/functions',file),join(stage,'supabase/functions',file));
for (const [source,name,hash] of artifacts) { const path=join(root,'package',source); assert.equal(sha(path),hash); transfer(path,join(stage,'supabase/functions',vendor,name)); }
transfer(join(root,'package','dist/index.d.ts'),join(stage,'supabase/functions',vendor,'magick.d.ts'));
transfer('supabase/storage/recipe-images-config.toml.example',join(stage,'supabase/config.toml'));
const cli = join(root,'cli/node_modules/@supabase/cli-windows-x64/bin/supabase.exe');
assert.equal(run(cli,['--version'],stage),'3.8.0');
const validation = JSON.parse(run(cli,['config','validate','--workdir',stage,'--output-format','json'],stage));
assert.equal(validation.valid,true); assert.equal(validation.complete,true);
assert.deepEqual(validation.errors,[]); assert.deepEqual(validation.warnings,[]); assert.deepEqual(validation.remotes,[]);
console.log('KINGAS_LIFECYCLE_CONFIG_OK');
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
let container;
function create(name, source, target, args) {
  container = d(['create','--name',label+'-'+name,'--label',`kingas.lifecycle.bundle=${label}`,'--network','none','--pull=never','--read-only','--memory','768m','--tmpfs','/tmp:rw,nosuid,nodev','-e','DENO_DIR=/tmp/deno','--mount',`type=bind,source=${source},target=${target}`,image,...args]);
  const [detail]=JSON.parse(d(['inspect',container]));
  assert.equal(detail.Id,container); assert.equal(detail.Config.Labels['kingas.lifecycle.bundle'],label);
  assert.equal(detail.HostConfig.NetworkMode,'none'); assert.equal(detail.HostConfig.ReadonlyRootfs,true); assert.equal(detail.HostConfig.PublishAllPorts,false);
  assert.deepEqual(detail.HostConfig.PortBindings,{}); assert.equal(detail.Mounts.length,1); assert.equal(detail.Mounts[0].Destination,target);
}
function removeContainer() {
  if (!container) return;
  const [detail]=JSON.parse(d(['inspect',container]));
  assert.equal(detail.Id,container); assert.equal(detail.Config.Labels['kingas.lifecycle.bundle'],label);
  if (detail.State.Running) d(['stop',container]);
  d(['rm',container]); container=undefined;
}
function command(name,args) {
  create(name,stage,'/stage',args);
  d(['start','-a',container]);
  const [detail]=JSON.parse(d(['inspect',container]));
  assert.equal(detail.State.ExitCode,0);
  removeContainer();
}
function walk(directory) { return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(join(directory,entry.name)):[join(directory,entry.name)]); }
try {
  for (const [name,short] of [['upload-recipe-image','upload'],['manage-recipe-images','manage']]) {
    const entry = `/stage/supabase/functions/${name}/index.ts`;
    const staticFiles = short==='upload' ? artifacts.filter(([,file])=>file!=='magick.js').flatMap(([,file])=>['--static','/stage/supabase/functions/'+vendor+file]) : [];
    const bundle=join(stage,short+'.eszip');
    command('bundle-'+short,['bundle','--entrypoint',entry,...staticFiles,'--output',`/stage/${short}.eszip`,'--checksum','sha256','--timeout','120']);
    assert.ok(statSync(bundle).size>0 && statSync(bundle).size<20_000_000);
    console.log(`PACKAGE ${short} ${statSync(bundle).size} ${sha(bundle)}`);
    command('unbundle-'+short,['unbundle','--eszip',`/stage/${short}.eszip`,'--output',`/stage/unpacked-${short}`]);
    const unpacked=walk(join(stage,'unpacked-'+short));
    // ESZIP:s extraherade moduler och statiska byte kontrolleras mot de stagingfiler som ingår.
    for (const file of short==='upload'?artifacts.map(([,name])=>name):[]) {
      const candidates=unpacked.filter(path=>basename(path)===file);
      assert.equal(candidates.length,1,`Missing or duplicated ${file}`);
      assert.equal(sha(candidates[0]),sha(join(stage,'supabase/functions',vendor,file)));
    }
    assert.equal(unpacked.filter(path=>basename(path)==='index.ts').length,1);
    transfer(bundle,join(service,short+'.eszip'));
  }
  if (!process.argv.includes('--package-only')) {
  const magick = await import(new URL('file:///'+join(root,'package/dist/index.js').replaceAll('\\','/')).href);
  await magick.initializeImageMagick(readFileSync(join(root,'package/dist/x86/magick.wasm')));
  const { writeFileSync }=await import('node:fs');
  const ppm=Buffer.concat([Buffer.from('P6\n64 64\n255\n'),Buffer.alloc(64*64*3,83)]);
  const fixture=magick.ImageMagick.read(ppm,item=>{item.quality=100;item.settings.setDefine(magick.MagickFormat.WebP,'lossless',true);return item.write(magick.MagickFormat.WebP,bytes=>Buffer.from(bytes));});
  assert.equal(fixture.toString('ascii',12,16),'VP8L');writeFileSync(join(service,'valid.bin'),fixture);
  transfer('tests/storage/lifecycle-bundle-smoke-main.ts',join(service,'main/index.ts'));
  create('smoke',service,'/service',['start','--main-service','/service/main','--ip','127.0.0.1','--port','9000']);
  d(['start',container]);
  let logs='';
  for(let i=0;i<90;i++) { logs=d(['logs',container]); if(logs.includes('KINGAS_LIFECYCLE_ESZIP_SMOKE_OK')||logs.includes('KINGAS_LIFECYCLE_ESZIP_SMOKE_FAILED')) break; await wait(1000); }
  console.log(logs.split(/\r?\n/).filter(line=>line.includes('PASS ')||line.includes('KINGAS_LIFECYCLE_ESZIP')).join('\n'));
  assert.ok(logs.includes('KINGAS_LIFECYCLE_ESZIP_SMOKE_OK'));
  }
} finally { removeContainer(); }
