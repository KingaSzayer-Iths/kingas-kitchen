import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const docker = 'C:/Program Files/Docker/Docker/resources/bin/docker.exe';
const image = 'sha256:27aa017e1766f3ab3af3701c15f045b222603c679d06876caadc9d24f6093ade';
const label = `kingas-image-lifecycle-${randomUUID().slice(0, 12)}`;
const origin = 'http://synthetic.invalid';
const admin = '11111111-1111-4111-8111-111111111111';
const paths = Array.from({ length: 10 }, (_, i) => `recipes/00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}.webp`);
const ids = paths.map((_, i) => `10000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`);
const url = i => `${origin}/storage/v1/object/public/recipe-images/${paths[i]}`;
const run = (args, input) => execFileSync(docker, args, { input, encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024 }).trim();
const inventory = () => ['ps -aq --no-trunc', 'image ls -aq --no-trunc', 'volume ls -q', 'network ls -q --no-trunc']
  .map(command => [...new Set(run(command.split(' ')).split(/\r?\n/).filter(Boolean))].sort());
const before = inventory();
let id;
let passed = 0;
const sqlArgs = () => ['exec', '-i', id, 'psql', '-X', '-qAt', '-U', 'postgres', '-d', 'kingas_lifecycle', '-v', 'ON_ERROR_STOP=1'];
const sql = input => run(sqlArgs(), input);
const asService = query => sql(`SET ROLE service_role; ${query}`);
const quote = value => `'${String(value).replaceAll("'", "''")}'`;
const actionSql = (action, data = {}) => `SELECT public.recipe_image_manage(${quote(action)},${quote(JSON.stringify(data))}::jsonb);`;
const action = (name, data) => JSON.parse(asService(actionSql(name, data)));
const check = (condition, name) => { assert.ok(condition, name); passed++; console.log(`PASS ${name}`); };
const object = i => ({ path: paths[i], objectId: ids[i] });
const rowInsert = (recipeId, imageUrl) => `INSERT INTO public.recipes(id,slug,title,description,category,subcategory,prep_time_minutes,cook_time_minutes,total_time_minutes,servings,difficulty,image_url,image_alt,ingredients,instructions) VALUES (${quote(recipeId)},${quote(recipeId)},'Synthetic','Synthetic','Soppor','Grönsakssoppor',1,1,2,2,'Lätt',${quote(imageUrl)},'Synthetic','[]',ARRAY['Synthetic']);`;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function cleanup() {
  if (id) {
    const [target] = JSON.parse(run(['inspect', id]));
    assert.equal(target.Id, id);
    assert.equal(target.Config.Labels['kingas.lifecycle'], label);
    if (target.State.Running) run(['stop', id]);
    run(['rm', id]);
  }
  assert.deepEqual(inventory(), before);
  console.log('KINGAS_IMAGE_LIFECYCLE_DOCKER_CLEANUP_OK');
}
function asyncSql(input) {
  return new Promise(resolve => {
    const process = spawn(docker, sqlArgs(), { windowsHide: true });
    let stdout = '', stderr = '';
    process.stdout.on('data', data => { stdout += data; });
    process.stderr.on('data', data => { stderr += data; });
    process.on('error', error => resolve({ code: -1, stdout, stderr: String(error) }));
    process.on('close', code => resolve({ code, stdout, stderr }));
    process.stdin.end(input);
  });
}
async function waitForSleep(marker) {
  for (let i = 0; i < 50; i++) {
    if (sql(`SELECT count(*) FROM pg_stat_activity WHERE wait_event='PgSleep' AND position(${quote(marker)} IN query)>0;`) === '1') return;
    await wait(100);
  }
  throw Error('Concurrency synchronization failed');
}

try {
  assert.equal(run(['image','inspect',image,'--format','{{.Id}}']),image);
  assert.equal(run(['ps','-a','--filter',`name=^/${label}$`,'-q']), '');
  id = run(['run','-d','--name',label,'--label',`kingas.lifecycle=${label}`,'--pull=never','--network','none','--read-only',
    '--memory','512m','--shm-size','64m','--tmpfs','/tmp:rw,noexec,nosuid,nodev,mode=1777','--tmpfs','/var/lib/postgresql/data:rw,nosuid,nodev',
    '--tmpfs','/var/run/postgresql:rw,nosuid,nodev,mode=1777','-e','POSTGRES_HOST_AUTH_METHOD=trust','-e','POSTGRES_DB=kingas_lifecycle',image,'-c','listen_addresses=']);
  const [settings] = JSON.parse(run(['inspect',id]));
  assert.equal(settings.Id,id); assert.equal(settings.HostConfig.NetworkMode,'none'); assert.equal(settings.HostConfig.ReadonlyRootfs,true);
  assert.equal(settings.HostConfig.PublishAllPorts,false); assert.deepEqual(settings.HostConfig.PortBindings,{}); assert.deepEqual(settings.Mounts,[]);
  assert.equal(settings.Config.Labels['kingas.lifecycle'],label);
  for (let i=0;i<60;i++) { try { run(['exec',id,'pg_isready','-U','postgres','-d','kingas_lifecycle']); if (sql("SELECT current_setting('server_version');").startsWith('17.12')) break; } catch {} await wait(500); }
  check(sql("SELECT current_setting('server_version_num');") === '170012','PostgreSQL 17.12, isolated');

  // Återanvänd receptschemat och RPC-koden, men ersätt alla historiska identiteter med en syntetisk UUID i minnet.
  const oldFixture = readFileSync(new URL('../sql/recipe-tags.test.sql',import.meta.url),'utf8').split('\\ir ')[0];
  let fixture = oldFixture.replace(/WHEN 'admin' THEN '[0-9a-f-]{36}'::uuid/i, `WHEN 'admin' THEN '${admin}'::uuid`)
    .replace('REFERENCES public.recipes (id)', 'REFERENCES public.recipes (id) ON DELETE CASCADE');
  fixture += `\nCREATE ROLE service_role BYPASSRLS; GRANT USAGE ON SCHEMA public TO service_role; GRANT DELETE ON public.recipes TO authenticated;
    CREATE POLICY admin_delete ON public.recipes FOR DELETE TO authenticated USING (current_setting('recipe_test.identity',true)='admin');
    CREATE SCHEMA storage; CREATE TABLE storage.objects(id uuid PRIMARY KEY,name text NOT NULL,bucket_id text NOT NULL,created_at timestamptz NOT NULL,updated_at timestamptz NOT NULL,metadata jsonb NOT NULL,UNIQUE(bucket_id,name));
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;`;
  sql(fixture);
  for(const name of ['20261206140000_create_recipe_function.sql','20261206150000_update_recipe_function.sql','20261206160000_delete_recipe_function.sql','20261215120000_add_recipe_tag_ids.sql']) {
    const source=readFileSync(new URL(`../../supabase/migrations/${name}`,import.meta.url),'utf8');
    const synthetic=source.replace(/'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'(?:::uuid)?/gi,`'${admin}'::uuid`);
    sql(synthetic);
  }
  if (process.argv.includes('--sql-checks-only')) {
    // Testa endast nya SQL95/97 mot riktiga PostgreSQL-kataloger och syntetisk Storage-metadata.
    sql(`CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;
      INSERT INTO storage.buckets VALUES('recipe-images','recipe-images',true,1000000,ARRAY['image/webp']);
      INSERT INTO storage.objects VALUES('${ids[0]}','${paths[0]}','recipe-images',now()-interval '2 days',now()-interval '2 days','{"size":82,"mimetype":"image/webp"}');`);
    sql(rowInsert('initial','/local-image.png'));
    function runControl(filename) {
      const source=readFileSync(new URL(`../../supabase/storage/${filename}`,import.meta.url),'utf8')
        .replaceAll('1267aaac-2fe8-41e2-8b58-0dd144c194c1',ids[0])
        .replaceAll('b9324b77-2f55-4c60-a2ef-2dcc8b423012',paths[0].slice(8,-5));
      return Object.fromEntries(sql(source).split(/\r?\n/).map(line=>[line.slice(0,line.indexOf('|')),JSON.parse(line.slice(line.indexOf('|')+1))]));
    }
    const before=runControl('recipe-image-lifecycle-preflight.sql');
    const pre=before['01_summary'];
    for (const [key,value] of Object.entries(pre)) if(typeof value==='boolean' && !key.startsWith('service_role_')) check(value,`SQL95 ${key}`);
    check(pre.target_reference_count===0 && pre.bucket_object_count===1 && pre.recipe_count===1 && pre.private_source_count===0,'SQL95 synthetic reference and object counts');
    sql("SET kingas.recipe_image_origin='https://synthetic.invalid';\n"+readFileSync(new URL('../../supabase/migrations/20261228120000_recipe_image_lifecycle.sql',import.meta.url),'utf8'));
    const after=runControl('recipe-image-lifecycle-postflight.sql');
    const post=after['01_summary'];
    for (const [key,value] of Object.entries(post)) if(typeof value==='boolean' && !key.startsWith('service_role_')) check(value,`SQL97 ${key}`);
    check(post.registered_path_count===1 && post.detachment_count===0 && post.target_reference_count===0 && post.ambiguous_reference_count===0,'SQL97 registered identity and reference counts');
    assert.deepEqual(after['02_reference_fingerprints'],before['02_reference_fingerprints']);
    check(true,'SQL95/97 four fingerprints identical');
    console.log(`KINGAS_IMAGE_LIFECYCLE_SQL95_97_OK ${passed}/${passed}`);
  } else {
  const rpcBefore=sql("SELECT encode(sha256(convert_to(string_agg(pg_get_functiondef(oid),'' ORDER BY proname),'UTF8')),'hex') FROM pg_proc WHERE oid IN ('public.create_recipe(jsonb,text)'::regprocedure,'public.update_recipe(text,jsonb,text)'::regprocedure,'public.delete_recipe(text)'::regprocedure);");
  sql(paths.slice(0,8).map((path,i)=>`INSERT INTO storage.objects VALUES('${ids[i]}','${path}','recipe-images',now()-interval '2 days',now()-interval '2 days','{"size":82,"mimetype":"image/webp"}');`).join('\n'));
  sql(rowInsert('initial',url(0)) + rowInsert('shared',url(0)));
  const dataBefore=sql('SELECT jsonb_agg(to_jsonb(r) ORDER BY id) FROM public.recipes r;');
  const migration = readFileSync(new URL('../../supabase/migrations/20261228120000_recipe_image_lifecycle.sql',import.meta.url),'utf8');
  const installationOnly = process.argv.includes('--installation-only');
  if (installationOnly) {
    const absent = "SELECT to_regnamespace('recipe_image_internal') IS NULL AND to_regprocedure('public.recipe_image_manage(text,jsonb)') IS NULL AND NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname IN ('recipe_image_guard_statement','recipe_image_guard_row'));";
    assert.throws(() => sql(migration));
    check(sql(absent) === 't', 'missing origin rolls back installation');
    assert.equal((migration.match(/^COMMIT;$/gm) ?? []).length, 1);
    assert.throws(() => sql(`SET kingas.recipe_image_origin='${origin}';\n` + migration.replace(/^COMMIT;$/m, 'SELECT 1/0;\nCOMMIT;')));
    check(sql(absent) === 't' && sql('SELECT jsonb_agg(to_jsonb(r) ORDER BY id) FROM public.recipes r;') === dataBefore, 'late installation failure rolls back schema, RPC, triggers and preserves recipes');
  }
  sql(`SET kingas.recipe_image_origin='${origin}';\n`+migration);
  check(sql('SELECT jsonb_agg(to_jsonb(r) ORDER BY id) FROM public.recipes r;')===dataBefore,'migration preserves existing recipe rows');
  check(sql("SELECT encode(sha256(convert_to(string_agg(pg_get_functiondef(oid),'' ORDER BY proname),'UTF8')),'hex') FROM pg_proc WHERE oid IN ('public.create_recipe(jsonb,text)'::regprocedure,'public.update_recipe(text,jsonb,text)'::regprocedure,'public.delete_recipe(text)'::regprocedure);")===rpcBefore,'three RPC definitions unchanged');
  check(sql("SELECT NOT has_table_privilege('service_role','public.recipes','SELECT') AND NOT has_schema_privilege('authenticated','recipe_image_internal','USAGE') AND NOT has_function_privilege('authenticated','public.recipe_image_manage(text,jsonb)','EXECUTE') AND NOT has_function_privilege('anon','public.recipe_image_manage(text,jsonb)','EXECUTE') AND has_function_privilege('service_role','public.recipe_image_manage(text,jsonb)','EXECUTE');")==='t','least privilege');
  check(action('list').total===8 && action('list').used===1 && action('list').totalBytes===656,'inventory counts and storage bytes');
  const expiry = sql(`SELECT greatest(created_at,updated_at)+interval '24 hours' FROM storage.objects WHERE id='${ids[1]}';`);
  check(Date.parse(action('list').images.find(x=>x.path===paths[1]).protectionUntil)===Date.parse(expiry),'inventory protection deadline uses server timestamps');
  if (installationOnly) {
    check(sql("SELECT count(*) FROM pg_trigger WHERE tgrelid='public.recipes'::regclass AND tgname IN ('recipe_image_guard_statement','recipe_image_guard_row') AND tgenabled='O';") === '2', 'both reference guards installed');
    check(sql("SELECT count(*) FROM recipe_image_internal.paths WHERE state='available';") === '8', 'initial paths registered without Storage writes');
    console.log(`KINGAS_IMAGE_LIFECYCLE_INSTALLATION_OK ${passed}/${passed}`);
  } else {
  check(action('reserve',object(0)).ok===false,'shared image protected');
  sql("UPDATE public.recipes SET image_url='/local-image.png' WHERE id='initial';");
  check(action('reserve',object(0)).ok===false,'remaining shared reference protected');
  sql("DELETE FROM public.recipes WHERE id='shared';");
  check(action('list').images.find(x=>x.path===paths[0]).reviews.length===2,'durable detachments for both recipe changes');
  const detachedExpiry = sql(`SELECT max(detached_at)+interval '24 hours' FROM recipe_image_internal.detachments WHERE path='${paths[0]}';`);
  check(Date.parse(action('list').images.find(x=>x.path===paths[0]).protectionUntil)===Date.parse(detachedExpiry),'latest detachment extends displayed protection deadline');
  sql("UPDATE recipe_image_internal.detachments SET detached_at=now()-interval '2 days';");
  check(action('reserve',object(0)).ok===false,'age does not bypass pending review');
  check(action('confirm_detachment',{path:paths[0],recipeId:'initial',imageUrl:'/wrong.png'}).ok===false,'mismatched confirmation refused');
  check(action('confirm_detachment',{path:paths[0],recipeId:'initial',imageUrl:'/local-image.png'}).ok===true,'confirmed replacement releases matching review');
  const remaining=action('list').images.find(x=>x.path===paths[0]).reviews[0];
  check(action('review',{eventId:remaining.id,token:'0'.repeat(64)}).ok===false,'stale review token refused');
  check(action('review',{eventId:remaining.id,token:remaining.token}).ok===true,'persisted review can be recovered after client closes');
  const reservation=action('reserve',object(0));
  check(reservation.ok===true,'reservation committed after verified zero references');
  assert.throws(()=>sql(rowInsert('stale-ref',url(0))));
  check(action('claim',{path:paths[0]}).ok===false,'reserved path cannot be uploaded again');
  const begun=action('begin_delete',{...object(0),operationId:reservation.operationId});
  check(begun.ok===true && action('begin_delete',{...object(0),operationId:reservation.operationId}).ok===false,'exactly one delete authorization');
  check(action('resume',object(0)).ok===false,'no concurrent retry during active deletion');
  check(action('reconcile',object(0)).ok===false,'present object remains reserved after uncertain outcome');
  sql(`DELETE FROM storage.objects WHERE id='${ids[0]}';`); // Simulerar metadataeffekten av lyckat officiellt Storage-anrop.
  check(action('reconcile',object(0)).deleted===true,'reconciliation confirms object absence');
  assert.throws(()=>sql(rowInsert('deleted-ref',url(0))));
  check(action('claim',{path:paths[0]}).ok===false,'deleted path permanently blocked');
  check(action('reserve',{path:paths[1],objectId:ids[2]}).ok===false,'object identity mismatch refused');
  assert.throws(()=>sql(rowInsert('alias',url(1)+'?download=true')));
  assert.throws(()=>sql(rowInsert('encoded',url(1).replace('recipe-images','recipe%2dimages'))));
  check(true,'alternative managed URLs refused');
  const claim=action('claim',{path:paths[8]});
  check(claim.ok===true && action('claim',{path:paths[8]}).ok===false,'upload path uniqueness');
  assert.throws(()=>sql(rowInsert('unconfirmed-upload',url(8))));
  sql(`INSERT INTO storage.objects VALUES('${ids[8]}','${paths[8]}','recipe-images',now(),now(),'{"size":82,"mimetype":"image/webp"}');`);
  check(action('complete_upload',{path:paths[8],size:81}).ok===false && action('complete_upload',{path:paths[8],size:82}).ok===true,'upload confirmation verifies actual metadata');
  sql(rowInsert('confirmed-upload',url(8)));
  check(action('reserve',object(8)).ok===false,'new image protected');
  sql("UPDATE public.recipes SET image_url='/placeholder.png' WHERE id='confirmed-upload';");
  check(action('confirm_detachment',{path:paths[8],recipeId:'confirmed-upload',imageUrl:'/placeholder.png'}).ok===true && action('reserve',object(8)).ok===false,'24h protection after confirmed detachment');

  const writer=asyncSql(`BEGIN; ${rowInsert('concurrent-writer',url(2))} SELECT pg_sleep(8) /* writer_lock */; COMMIT;`);
  await waitForSleep('writer_lock');
  const writerFirst=action('reserve',object(2));
  check((await writer).code===0 && writerFirst.ok===false,'concurrent writer wins before reservation');
  const reserver=asyncSql(`BEGIN; SET ROLE service_role; ${actionSql('reserve',object(3))} SELECT pg_sleep(8) /* reserve_lock */; COMMIT;`);
  await waitForSleep('reserve_lock');
  const lateReference=await asyncSql(rowInsert('late-writer',url(3)));
  check((await reserver).code===0 && lateReference.code!==0 && lateReference.stderr.includes('inte tillgänglig'),'reservation wins before concurrent reference');
  const oldSnapshot=asyncSql(`BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT count(*) FROM public.recipes; SELECT pg_sleep(8) /* old_snapshot */; ${rowInsert('old-snapshot',url(4))} COMMIT;`);
  await waitForSleep('old_snapshot');
  check(action('reserve',object(4)).ok===true,'reservation during older snapshot');
  const rr=await oldSnapshot;
  check(rr.code!==0 && rr.stderr.includes('could not serialize access'),'older snapshot cannot bypass reservation');
  console.log(`KINGAS_IMAGE_LIFECYCLE_SQL_OK ${passed}/${passed}`);
  }
  }
} finally {
  cleanup();
}
