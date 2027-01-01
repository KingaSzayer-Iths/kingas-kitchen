import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const origin = 'http://127.0.0.1:5174';
const admin = '11111111-1111-4111-8111-111111111111';
const tempRoot = await realpath(tmpdir());
const cacheDir = await mkdtemp(join(tempRoot, 'kingas-3c1-tips-vite-'));
const recipes = ['TEST – Med tips', 'TEST – Utan tips'].map((title, index) => ({
  id: `test-tips-${index + 1}`, slug: index ? 'test-utan-tips' : 'test-med-tips', title,
  description: 'Syntetiskt recept för verifiering av tips.', category: 'Soppor', subcategory: 'Grönsakssoppor',
  occasions: [], tag_ids: [], prep_time_minutes: 5, cook_time_minutes: 15, total_time_minutes: 20,
  servings: 2, difficulty: 'Lätt', image_url: '/images/recipes/recipe-placeholder.png', image_alt: 'Syntetisk bild',
  is_featured: false, ingredients: [{ id: 'test-ing', name: 'Morot', amount: 2, unit: 'st' }],
  instructions: ['Koka i 15 minuter.', 'Smaka av.'], serving_tips: 'Servera med en klick crème fraiche.',
  tips: index ? null : 'Förvara i kylskåp i upp till tre dagar.\nSoppan går bra att frysa in.',
  default_rating: null, created_at: '2027-01-01T12:00:00Z',
}));
const sources = [{ recipe_id: recipes[0].id, imported_from_url: 'https://source.invalid/soppa' }];
const mockSource = `
const session={access_token:'synthetic.test.token',user:{id:${JSON.stringify(admin)}}};
const req=body=>fetch('/__tips_data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json());
export const supabase={
  auth:{onAuthStateChange(cb){queueMicrotask(()=>cb('SIGNED_IN',session));return {data:{subscription:{unsubscribe(){}}}}},getSession:async()=>({data:{session},error:null})},
  from(table){let from=0,to=999;const q={select(){return q},order(){return q},range(start,end){from=start;to=end;return q},abortSignal(){return q},then(resolve,reject){return req({table,from,to}).then(resolve,reject)}};return q},
  rpc(name,args){return req({name,args})}
};`;
const json = (res, body, status = 200) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
};
async function read(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1_000_000) throw Error('Syntetisk storleksgräns.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const server = await createServer({
  configFile: false, envDir: false, cacheDir,
  plugins: [react(), {
    name: 'synthetic-tips', enforce: 'pre',
    transform(code, id) {
      if (id.replaceAll('\\', '/').endsWith('/src/lib/supabase.ts')) return mockSource;
      if (id.replaceAll('\\', '/').endsWith('/src/lib/adminAuth.ts')) {
        return code.replace(/export const ADMIN_USER_ID = '[^']+'/, `export const ADMIN_USER_ID = '${admin}'`);
      }
    },
    configureServer(vite) {
      vite.middlewares.use(async (req, res, next) => {
        res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self' ws://127.0.0.1:5174; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; frame-src 'none'; form-action 'self'");
        try {
          if (req.url === '/__tips_data' && req.method === 'POST') {
            const body = await read(req);
            if (body.table) {
              const rows = body.table === 'recipes' ? recipes : body.table === 'recipe_sources' ? sources : [];
              return json(res, { data: rows.slice(body.from, body.to + 1), count: rows.length, error: null });
            }
            const row = recipes.find(recipe => recipe.id === body.args?.p_recipe_id);
            const input = body.args?.p_recipe;
            if (body.name === 'delete_recipe' && row) {
              recipes.splice(recipes.indexOf(row), 1);
              const sourceIndex = sources.findIndex(source => source.recipe_id === row.id);
              if (sourceIndex >= 0) sources.splice(sourceIndex, 1);
              return json(res, { data: row.id, error: null });
            }
            if (input && (body.name === 'create_recipe' || body.name === 'update_recipe' && row)) {
              const data = body.name === 'create_recipe'
                ? { ...input, tips: input.tips ?? null, tag_ids: input.tag_ids ?? [], created_at: input.created_at }
                : Object.assign(row, input, { id: row.id, created_at: row.created_at });
              if (body.name === 'create_recipe') recipes.push(data);
              if (body.args.p_source_url) {
                const source = sources.find(item => item.recipe_id === data.id);
                if (source) source.imported_from_url = body.args.p_source_url;
                else sources.push({ recipe_id: data.id, imported_from_url: body.args.p_source_url });
              }
              return json(res, { data, error: null });
            }
            return json(res, { data: null, error: { message: 'Syntetiskt anrop avvisat' } });
          }
          if (req.url === '/api/import-recipe' && req.method === 'POST') {
            const body = await read(req);
            if (body.url !== 'https://recipe.invalid/tips') return json(res, { ok: false, code: 'INVALID_URL' }, 400);
            return json(res, {
              ok: true, finalUrl: body.url, jsonLdObjects: [{ '@type': 'Recipe', name: 'TEST – Import med tips',
                description: 'Syntetiskt importutkast.', image: `${origin}/images/recipes/recipe-placeholder.png`,
                prepTime: 'PT5M', cookTime: 'PT15M', recipeYield: '2', recipeIngredient: ['2 morötter'],
                servingTips: 'Servera med bröd.', recipeTips: 'Frys in i portionslådor.\nTina i kylskåp.',
                recipeInstructions: [{ '@type': 'HowToStep', text: 'Koka morötterna.' }] }],
            });
          }
          if (req.url?.startsWith('/functions/') || req.url?.startsWith('/rest/') || req.url?.startsWith('/api/')) return json(res, { error: 'Blockerat i testmiljön' }, 403);
          next();
        } catch { json(res, { error: 'Syntetiskt fel' }, 400); }
      });
    },
  }],
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(origin),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('synthetic-publishable'),
  },
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  optimizeDeps: { noDiscovery: true, include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-router-dom'] },
});
async function close() {
  await server.close();
  const resolved = await realpath(cacheDir);
  if (resolved !== cacheDir || dirname(resolved) !== tempRoot || !basename(resolved).startsWith('kingas-3c1-tips-vite-')) throw Error('Cache identity mismatch');
  await rm(resolved, { recursive: true, force: true });
}
process.once('SIGINT', () => void close());
process.once('SIGTERM', () => void close());
try {
  await server.listen();
  console.log(`KINGAS_TIPS_MANUAL_READY ${origin}/recept/test-med-tips`);
} catch (error) {
  await close();
  throw error;
}
