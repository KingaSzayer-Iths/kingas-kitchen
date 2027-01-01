import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';

const docker = 'C:/Program Files/Docker/Docker/resources/bin/docker.exe';
const image = 'sha256:27aa017e1766f3ab3af3701c15f045b222603c679d06876caadc9d24f6093ade';
const name = `kingas-tips-${randomUUID().slice(0, 12)}`;
const database = 'kingas_tips';
const admin = '11111111-1111-4111-8111-111111111111';
const path = 'recipes/00000000-0000-4000-8000-000000000001.webp';
const blockedPath = 'recipes/00000000-0000-4000-8000-000000000002.webp';
const origin = 'https://synthetic.invalid';
const run = (args, input) => execFileSync(docker, args, { input, encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const inventory = () => ['ps -aq --no-trunc', 'image ls -aq --no-trunc', 'volume ls -q', 'network ls -q --no-trunc']
  .map(command => [...new Set(run(command.split(' ')).split(/\r?\n/).filter(Boolean))].sort());
const before = inventory();
let containerId;
let passed = 0;
const sql = input => run(['exec', '-i', containerId, 'psql', '-X', '-qAt', '-U', 'postgres', '-d', database, '-v', 'ON_ERROR_STOP=1'], input);
const check = (condition, label) => { assert.ok(condition, label); passed++; console.log(`PASS ${label}`); };
const migration = file => readFileSync(new URL(`../../supabase/migrations/${file}`, import.meta.url), 'utf8')
  .replace(/'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'(?:::uuid)?/gi, `'${admin}'::uuid`);
const asAdmin = query => sql(`SET ROLE authenticated; SET recipe_test.identity='admin'; ${query}`);
const payload = "(SELECT to_jsonb(r) - 'tips' FROM public.recipes r WHERE id='recipe-1')";
const update = data => asAdmin(`SELECT (public.update_recipe('recipe-1',${data},NULL)).tips;`);
const readRecipes = excludeTips => sql(`SELECT jsonb_agg(${excludeTips ? "to_jsonb(r)-'tips'" : 'to_jsonb(r)'} ORDER BY id) FROM public.recipes r;`);

try {
  assert.equal(run(['image', 'inspect', image, '--format', '{{.Id}}']), image);
  assert.equal(run(['ps', '-a', '--filter', `name=^/${name}$`, '-q']), '');
  containerId = run(['run', '-d', '--name', name, '--label', `kingas.tips=${name}`, '--pull=never',
    '--network', 'none', '--read-only', '--memory', '512m', '--shm-size', '64m',
    '--tmpfs', '/tmp:rw,noexec,nosuid,nodev,mode=1777', '--tmpfs', '/var/lib/postgresql/data:rw,nosuid,nodev',
    '--tmpfs', '/var/run/postgresql:rw,nosuid,nodev,mode=1777', '-e', 'POSTGRES_HOST_AUTH_METHOD=trust',
    '-e', `POSTGRES_DB=${database}`, image, '-c', 'listen_addresses=']);
  const [inspection] = JSON.parse(run(['inspect', containerId]));
  assert.equal(inspection.Id, containerId);
  assert.equal(inspection.Config.Labels['kingas.tips'], name);
  assert.equal(inspection.HostConfig.NetworkMode, 'none');
  assert.equal(inspection.HostConfig.ReadonlyRootfs, true);
  assert.deepEqual(inspection.HostConfig.PortBindings, {});
  assert.deepEqual(inspection.Mounts, []);
  for (let i = 0; i < 60; i++) {
    try { if (sql("SELECT current_setting('server_version_num');") === '170012') break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  check(sql("SELECT current_setting('server_version_num');") === '170012', 'Isolerad PostgreSQL 17.12');

  // Återanvänd verifierad syntetisk modell och ersätt administratörsidentiteten i minnet.
  const fixture = readFileSync(new URL('./recipe-tags.test.sql', import.meta.url), 'utf8').split('\\ir ')[0]
    .replace(/WHEN 'admin' THEN '[0-9a-f-]{36}'::uuid/i, `WHEN 'admin' THEN '${admin}'::uuid`)
    .replace('REFERENCES public.recipes (id)', 'REFERENCES public.recipes (id) ON DELETE CASCADE');
  sql(fixture + `
    CREATE ROLE service_role BYPASSRLS;
    GRANT USAGE ON SCHEMA public TO service_role;
    GRANT DELETE ON public.recipes TO authenticated;
    CREATE POLICY admin_delete ON public.recipes FOR DELETE TO authenticated USING (current_setting('recipe_test.identity',true)='admin');
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text NOT NULL,public boolean NOT NULL,file_size_limit bigint,allowed_mime_types text[]);
    ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;
    INSERT INTO storage.buckets VALUES ('recipe-images','recipe-images',true,1000000,ARRAY['image/webp']);
    CREATE TABLE storage.objects(id uuid PRIMARY KEY,name text NOT NULL,bucket_id text NOT NULL,created_at timestamptz NOT NULL,updated_at timestamptz NOT NULL,metadata jsonb NOT NULL,UNIQUE(bucket_id,name));
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    INSERT INTO storage.objects VALUES ('10000000-0000-4000-8000-000000000001','${path}','recipe-images',now()-interval '2 days',now()-interval '2 days','{"size":82,"mimetype":"image/webp"}');
  `);
  for (const file of ['20261206140000_create_recipe_function.sql', '20261206150000_update_recipe_function.sql',
    '20261206160000_delete_recipe_function.sql', '20261215120000_add_recipe_tag_ids.sql']) {
    const definition = migration(file);
    sql(process.argv.includes('--rpc-diagnostic-only') && file.includes('add_recipe_tag_ids')
      ? definition.replace(/\r?\n/g, '\r\n') : definition);
  }
  sql(`
    INSERT INTO public.recipes(id,slug,title,description,category,subcategory,prep_time_minutes,cook_time_minutes,total_time_minutes,servings,difficulty,image_url,image_alt,ingredients,instructions,serving_tips)
    SELECT 'recipe-'||n,'recipe-'||n,'Synthetic '||n,'Synthetic','Soppor','Grönsakssoppor',1,1,2,2,'Lätt',
      CASE WHEN n<=2 THEN '${origin}/storage/v1/object/public/recipe-images/${path}' ELSE '/local.png' END,
      'Synthetic','[{"id":"ingredient-1","name":"Ingrediens"}]',ARRAY['Synthetic'],'Servera direkt.'
    FROM generate_series(1,15) n;
    INSERT INTO public.recipe_sources SELECT 'recipe-'||n,'https://source.invalid/'||n FROM generate_series(1,6) n;
  `);
  sql(`SET kingas.recipe_image_origin='${origin}';\n` + migration('20261228120000_recipe_image_lifecycle.sql'));
  sql(`INSERT INTO recipe_image_internal.paths(path,state) VALUES ('${blockedPath}','deleted');`);
  const preflight = readFileSync(new URL('../../supabase/storage/recipe-tips-preflight.sql', import.meta.url), 'utf8');
  const preflightRows = sql(preflight).split('\n').map(line => JSON.parse(line.slice(line.indexOf('|') + 1)));
  check(preflightRows.length === 3 && preflightRows[0].read_only === true && preflightRows[0].tips_absent === true &&
    preflightRows[0].recipe_count === 15 && preflightRows[0].registry_count === 2 &&
    preflightRows[0].lifecycle_trigger_count === 2 && Object.values(preflightRows[1]).every(hash => /^[a-f0-9]{64}$/.test(hash)) &&
    Object.values(preflightRows[2]).every(hash => /^[a-f0-9]{64}$/.test(hash)), 'SQL100 returnerar skrivskyddade kontrollvärden och fingeravtryck');
  if (process.argv.includes('--rpc-diagnostic-only')) {
    sql(migration('20270101120000_add_recipe_tips.sql'));
    let diagnostic = readFileSync(new URL('../../supabase/storage/recipe-tips-rpc-diagnostic.sql', import.meta.url), 'utf8');
    diagnostic = diagnostic.replaceAll('440b046e6b98d0abdeb04d3a16e181aaa626fe93d184100cfc942cadde0d5a9a', preflightRows[1].recipe_rpc_sha256);
    for (const file of ['20261215120000_add_recipe_tag_ids.sql', '20261206160000_delete_recipe_function.sql']) {
      const hashes = text => [...text.replace(/\r\n/g, '\n').matchAll(/CREATE(?: OR REPLACE)? FUNCTION public\.(\w+)\([\s\S]*?AS \$\$([\s\S]*?)\$\$;/gi)]
        .map(match => createHash('sha256').update(match[2]).digest('hex'));
      const original = hashes(readFileSync(new URL(`../../supabase/migrations/${file}`, import.meta.url), 'utf8'));
      const synthetic = hashes(migration(file));
      original.forEach((hash, index) => { diagnostic = diagnostic.replace(hash, synthetic[index]); });
    }
    const result = sql(diagnostic).split('\n').map(line => JSON.parse(line.slice(line.indexOf('|') + 1)));
    check(result.length === 2 && result[0].read_only && result[0].functions.every(rpc => rpc.previous_body_matches_migration && rpc.definition_contains_body), 'SQL103A tidigare funktionskroppar matchar migrationsunderlaget');
    const matches = result[1].candidates.filter(candidate => candidate.matches_sql100);
    check(result[1].candidate_count === 8 && matches.length === 1 && matches[0].create_line_endings === 'CRLF' && matches[0].update_line_endings === 'CRLF' && matches[0].delete_line_endings === 'CRLF', 'SQL103A identifierar exakt historisk CRLF-kombination');
  } else if (process.argv.includes('--postflight-only')) {
    const tipsMigration = migration('20270101120000_add_recipe_tips.sql');
    sql(tipsMigration);
    let postflight = readFileSync(new URL('../../supabase/storage/recipe-tips-postflight.sql', import.meta.url), 'utf8');
    // Anpassa endast referenshasharna till fixturets syntetiska administratör.
    const references = ['20270101120000_add_recipe_tips.sql', '20261206160000_delete_recipe_function.sql'];
    for (const file of references) {
      const bodyHashes = text => [...text.replace(/\r\n/g, '\n').matchAll(/CREATE(?: OR REPLACE)? FUNCTION public\.(\w+)\([\s\S]*?AS \$\$([\s\S]*?)\$\$;/gi)]
        .map(match => createHash('sha256').update(match[2]).digest('hex'));
      const original = bodyHashes(readFileSync(new URL(`../../supabase/migrations/${file}`, import.meta.url), 'utf8'));
      const synthetic = bodyHashes(migration(file));
      original.forEach((hash, index) => { postflight = postflight.replace(hash, synthetic[index]); });
    }
    const after = sql(postflight).split('\n').map(line => JSON.parse(line.slice(line.indexOf('|') + 1)));
    check(after.length === 4 && after[0].read_only && after[0].recipe_column_count === 22 && after[0].tips_column_ok && after[0].null_tips_count === 15 && after[0].non_null_tips_count === 0, 'SQL103 kolumn och NULL-värden');
    const { recipe_rpc_sha256, ...otherBefore } = preflightRows[1];
    const { reconstructed_pre_migration_rpc_sha256, ...otherAfter } = after[1];
    assert.deepEqual(otherAfter, otherBefore);
    check(reconstructed_pre_migration_rpc_sha256 === recipe_rpc_sha256, 'SQL103 tidigare ACL, policy och rekonstruerad RPC-referens matchar');
    assert.deepEqual(after[2], preflightRows[2]);
    check(after[3].length === 3 && after[3].every(rpc => rpc.body_matches_migration && rpc.security_invoker && rpc.authenticated_execute && !rpc.anon_execute), 'SQL103 samtliga tre RPC-definitioner och bildlivscykelfingeravtryck matchar');
    check(after[0].anon_tips_select && !after[0].anon_tips_insert && !after[0].anon_tips_update && after[0].authenticated_tips_select && after[0].authenticated_tips_insert && after[0].authenticated_tips_update && !after[0].service_role_tips_select, 'SQL103 avsedda tipsbehörigheter');
  } else {
    const oldRecipes = readRecipes(false);
    const oldSources = sql('SELECT jsonb_agg(to_jsonb(s) ORDER BY recipe_id) FROM public.recipe_sources s;');
    const oldRegistry = sql('SELECT jsonb_agg(to_jsonb(p) ORDER BY path) FROM recipe_image_internal.paths p;');
    const oldPolicies = sql("SELECT jsonb_agg(to_jsonb(p) ORDER BY schemaname,tablename,policyname) FROM pg_policies p;");
    const oldRpcAcl = sql("SELECT jsonb_agg(jsonb_build_array(oid,proowner,proacl::text,prosecdef,proconfig) ORDER BY oid) FROM pg_proc WHERE oid IN ('public.create_recipe(jsonb,text)'::regprocedure,'public.update_recipe(text,jsonb,text)'::regprocedure,'public.delete_recipe(text)'::regprocedure);");
    const oldDelete = sql("SELECT pg_get_functiondef('public.delete_recipe(text)'::regprocedure);");
    const tipsMigration = migration('20270101120000_add_recipe_tips.sql');
    assert.throws(() => sql(tipsMigration.replace(/COMMIT;\s*$/, 'SELECT 1/0;\nCOMMIT;')));
    check(sql("SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='recipes' AND column_name='tips';") === '0' && readRecipes(false) === oldRecipes, 'Sent DDL-fel rullar tillbaka kolumn och data');
    sql(`UPDATE recipe_image_internal.paths SET state='reserved' WHERE path='${path}';`);
    assert.throws(() => sql(tipsMigration));
    check(sql("SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='recipes' AND column_name='tips';") === '0', 'Aktiv bildreservation stoppar migration');
    sql(`UPDATE recipe_image_internal.paths SET state='available' WHERE path='${path}';`);
    sql(tipsMigration);
    check(sql("SELECT count(*) FROM public.recipes WHERE tips IS NULL;") === '15' && readRecipes(true) === oldRecipes, '15 oförändrade recept med NULL tips');
    check(sql('SELECT jsonb_agg(to_jsonb(s) ORDER BY recipe_id) FROM public.recipe_sources s;') === oldSources, 'Sex privata källor oförändrade');
    check(sql('SELECT jsonb_agg(to_jsonb(p) ORDER BY path) FROM recipe_image_internal.paths p;') === oldRegistry, 'Bildregister och permanent spärr oförändrade');
    check(sql("SELECT jsonb_agg(to_jsonb(p) ORDER BY schemaname,tablename,policyname) FROM pg_policies p;") === oldPolicies &&
      sql("SELECT jsonb_agg(jsonb_build_array(oid,proowner,proacl::text,prosecdef,proconfig) ORDER BY oid) FROM pg_proc WHERE oid IN ('public.create_recipe(jsonb,text)'::regprocedure,'public.update_recipe(text,jsonb,text)'::regprocedure,'public.delete_recipe(text)'::regprocedure);") === oldRpcAcl, 'Policyer, RPC-identiteter och behörigheter oförändrade');
    check(sql("SELECT pg_get_functiondef('public.delete_recipe(text)'::regprocedure);") === oldDelete, 'DELETE-definition oförändrad');
    check(sql("SELECT NOT has_table_privilege('service_role','public.recipes','SELECT') AND has_column_privilege('anon','public.recipes','tips','SELECT') AND NOT has_function_privilege('anon','public.update_recipe(text,jsonb,text)','EXECUTE');") === 't', 'Publik läsning och befintligt skrivskydd');
    check(update(`${payload} || '{"tips":"  Förvara kallt.\\nFrys in.  "}'::jsonb`) === 'Förvara kallt.\nFrys in.', 'UPDATE normaliserar kanter och bevarar radbrytning');
    check(update(payload) === 'Förvara kallt.\nFrys in.', 'Äldre UPDATE bevarar tips');
    for (const invalid of ['42', 'true', '[]', '{}']) assert.throws(() => update(`${payload} || '{"tips":${invalid}}'::jsonb`));
    check(sql("SELECT tips FROM public.recipes WHERE id='recipe-1';") === 'Förvara kallt.\nFrys in.', 'Felaktiga JSON-typer avvisas utan ändring');
    assert.throws(() => sql(`SET ROLE authenticated; SET recipe_test.identity='visitor'; SELECT public.update_recipe('recipe-1',${payload} || '{"tips":"Obehörig"}'::jsonb,NULL);`));
    assert.throws(() => sql(`SET ROLE anon; SELECT public.update_recipe('recipe-1',${payload},NULL);`));
    check(sql("SELECT tips FROM public.recipes WHERE id='recipe-1';") === 'Förvara kallt.\nFrys in.', 'Obehöriga skrivningar nekas');
    update(`${payload} || '{"tips":null}'::jsonb`);
    check(sql("SELECT tips IS NULL FROM public.recipes WHERE id='recipe-1';") === 't', 'Uttrycklig null rensar');
    update(`${payload} || '{"tips":" \\n\\t "}'::jsonb`);
    check(sql("SELECT tips IS NULL FROM public.recipes WHERE id='recipe-1';") === 't', 'Blank text normaliseras till NULL');
    const createPayload = `${payload} || '{"id":"new-recipe","slug":"new-recipe","tips":"Frys in."}'::jsonb`;
    check(asAdmin(`SELECT (public.create_recipe(${createPayload},NULL)).tips;`) === 'Frys in.', 'CREATE med tips');
    assert.throws(() => asAdmin(`SELECT public.create_recipe(${payload} || '{"id":"bad-recipe","slug":"bad-recipe","tips":false}'::jsonb,NULL);`));
    check(sql("SELECT count(*) FROM public.recipes WHERE id='bad-recipe';") === '0', 'CREATE avvisar felaktig typ atomiskt');
    check(asAdmin(`SELECT (public.create_recipe(${payload} || '{"id":"legacy-recipe","slug":"legacy-recipe"}'::jsonb,NULL)).tips IS NULL;`) === 't', 'Äldre CREATE får NULL tips');
    check(sql('SELECT jsonb_agg(to_jsonb(s) ORDER BY recipe_id) FROM public.recipe_sources s;') === oldSources &&
      sql('SELECT jsonb_agg(to_jsonb(p) ORDER BY path) FROM recipe_image_internal.paths p;') === oldRegistry &&
      sql('SELECT count(*) FROM recipe_image_internal.detachments;') === '0', 'Receptkällor och bildskydd bevarade vid sparning');
  }
  console.log(`KINGAS_TIPS_SQL_OK ${passed}/${passed}`);
} finally {
  if (containerId) {
    const [target] = JSON.parse(run(['inspect', containerId]));
    assert.equal(target.Id, containerId);
    assert.equal(target.Config.Labels['kingas.tips'], name);
    if (target.State.Running) run(['stop', containerId]);
    run(['rm', containerId]);
  }
  assert.deepEqual(inventory(), before);
  console.log('KINGAS_TIPS_DOCKER_CLEANUP_OK');
}
