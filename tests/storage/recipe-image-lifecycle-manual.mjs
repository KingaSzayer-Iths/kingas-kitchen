import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { inspectWebp } from '../../supabase/functions/upload-recipe-image/webp.ts';

const origin = 'http://127.0.0.1:5174';
const prefix = `${origin}/storage/v1/object/public/recipe-images/`;
const admin = '11111111-1111-4111-8111-111111111111';
const tempRoot = await realpath(tmpdir());
const cacheDir = await mkdtemp(join(tempRoot, 'kingas-3d4-vite-'));
const bytes = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64');
const day = 24 * 60 * 60 * 1000;
const protectionUntil = (date = new Date().toISOString()) => new Date(Date.parse(date) + day).toISOString();
const images = Array.from({ length: 5 }, (_, i) => ({
  path: `recipes/${randomUUID()}.webp`, objectId: randomUUID(), bytes, createdAt: new Date(Date.now() - 172800000).toISOString(),
  state: ['available','available','protected','review','reserved'][i], reviews: [],
}));
const recipes = ['TEST A – Delad bild', 'TEST B – Delad bild', 'TEST C – Lokal bild'].map((title, i) => ({
  id: `test-${i+1}`, slug: `test-${i+1}`, title, description: 'Syntetiskt recept för bildhantering.', category: 'Huvudrätter', subcategory: 'Pasta', occasions: [],
  prep_time_minutes: 5, cook_time_minutes: 10, total_time_minutes: 15, servings: 2, difficulty: 'Lätt',
  image_url: i < 2 ? prefix+images[0].path : '/images/recipes/recipe-placeholder.png', image_alt: 'Syntetisk bild', is_featured: false,
  ingredients: [{id:'test-ing',name:'Pasta',amount:200,unit:'g'}], instructions: ['Koka pastan.'], serving_tips: null, default_rating: null, created_at: new Date().toISOString(), tag_ids: [],
}));
images[3].reviews = [{ id: randomUUID(), recipeId: recipes[2].id, title: recipes[2].title, token: 'a'.repeat(64), recipeExists: true, matchesExpected: true }];
// Bevara redan genomförda manuella tester när testservern behöver startas om.
if (process.argv[2]) {
  const saved = JSON.parse(await readFile(process.argv[2], 'utf8'));
  recipes.splice(0, recipes.length, ...saved.recipes);
  images.splice(0, images.length, ...saved.images.map(image => ({
    ...image, bytes: Buffer.from(image.bytes, 'base64'), state: ['used', 'ready'].includes(image.status) ? 'available' : image.status,
    protectionUntil: image.protectionUntil ?? protectionUntil(image.status === 'protected' ? new Date().toISOString() : image.createdAt),
  })));
}
for (const image of images) image.protectionUntil ??= protectionUntil(image.state === 'protected' ? new Date().toISOString() : image.createdAt);
// Tillräckligt många separata testobjekt för samtliga sidstorlekar.
while (images.length < 65) {
  const createdAt = new Date(Date.now() - 3 * day - images.length * 60_000).toISOString();
  images.push({path:`recipes/${randomUUID()}.webp`,objectId:randomUUID(),bytes,createdAt,state:'available',reviews:[],protectionUntil:protectionUntil(createdAt)});
}
const refs = image => recipes.filter(r => r.image_url === prefix+image.path);
const inventory = () => ({total:images.length, used: images.filter(i=>refs(i).length).length, unused:images.filter(i=>!refs(i).length).length, totalBytes:images.reduce((n,i)=>n+i.bytes.length,0), sizeComplete:true,
  images:images.map(i=>({path:i.path,objectId:i.objectId,registeredId:i.objectId,size:i.bytes.length,createdAt:i.createdAt,protectionUntil:i.protectionUntil, status:refs(i).length?'used':i.state==='available'?'ready':i.state,recipes:refs(i).map(r=>({id:r.id,title:r.title,slug:r.slug})),reviews:i.reviews,canResume:i.state==='reserved',canRecoverUpload:false}))});
const read = async req => { const chunks=[]; let size=0; for await(const chunk of req){ size+=chunk.length; if(size>1_000_000) throw Error('size'); chunks.push(chunk); } return Buffer.concat(chunks); };
const json = (res, body, status=200) => { res.statusCode=status; res.setHeader('Content-Type','application/json; charset=utf-8'); res.end(JSON.stringify(body)); };
const mockSource = `const session={access_token:'synthetic.test.token',user:{id:${JSON.stringify(admin)}}};
const req=async(body)=>fetch('/__manual_data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json());
export const supabase={auth:{onAuthStateChange(cb){queueMicrotask(()=>cb('SIGNED_IN',session));return {data:{subscription:{unsubscribe(){}}}}},getSession:async()=>({data:{session},error:null})},from(table){let from=0,to=999;const q={select(){return q},order(){return q},range(start,end){from=start;to=end;return q},abortSignal(){return q},then(resolve,reject){return req({table,from,to}).then(resolve,reject)}};return q},rpc(name,args){return req({name,args})}};`;
const server = await createServer({configFile:false,envDir:false,cacheDir,plugins:[react(),{name:'synthetic-image-lifecycle',enforce:'pre',transform(code,id){
  if(id.replaceAll('\\','/').endsWith('/src/lib/supabase.ts')) return mockSource;
  if(id.replaceAll('\\','/').endsWith('/src/lib/adminAuth.ts')) return code.replace(/export const ADMIN_USER_ID = '[^']+'/,`export const ADMIN_USER_ID = '${admin}'`);
},configureServer(server){server.middlewares.use(async(req,res,next)=>{
  res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' ws://127.0.0.1:5174; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; frame-src 'none'; form-action 'self'");
  try {
    if(req.url?.startsWith('/storage/v1/object/public/recipe-images/')) {const i=images.find(x=>prefix+x.path===origin+req.url);if(!i){res.statusCode=404;return res.end();}res.setHeader('Content-Type','image/webp');return res.end(i.bytes);}
    if(req.url==='/functions/v1/upload-recipe-image'){const b=await read(req);const dims=inspectWebp(b);const i={path:`recipes/${randomUUID()}.webp`,objectId:randomUUID(),bytes:b,createdAt:new Date().toISOString(),state:'protected',reviews:[],protectionUntil:protectionUntil()};images.push(i);return json(res,{ok:true,path:i.path,imageUrl:prefix+i.path,size:b.length,...dims});}
    if(req.url==='/functions/v1/manage-recipe-images') {const a=JSON.parse(await read(req));if(a.action==='list')return json(res,{ok:true,inventory:inventory()});const i=images.find(x=>x.path===a.path||x.reviews.some(r=>r.id===a.eventId));if(!i)return json(res,{ok:false,code:'PROTECTED'},409);
      if(a.action==='confirm_detachment') {i.state='protected';i.protectionUntil=protectionUntil();return json(res,{ok:true});}
      if(a.action==='review'){i.reviews=[];i.state='protected';i.protectionUntil=protectionUntil();return json(res,{ok:true});}
      if(a.action==='reconcile')return json(res,{ok:false,code:'DELETE_UNCONFIRMED'},502);
      if((a.action==='remove'&&i.state==='available'||a.action==='resume'&&i.state==='reserved')&&!refs(i).length&&a.objectId===i.objectId){images.splice(images.indexOf(i),1);return json(res,{ok:true,deleted:true});}
      return json(res,{ok:false,code:'PROTECTED'},409);
    }
    if(req.url==='/__manual_data'){const a=JSON.parse(await read(req));if(a.table){const rows=a.table==='recipes'?recipes:[];return json(res,{data:rows.slice(a.from,a.to+1),count:rows.length,error:null});}
      const old=recipes.find(r=>r.id===a.args.p_recipe_id);if(a.name==='delete_recipe'&&old){recipes.splice(recipes.indexOf(old),1);return json(res,{data:old.id,error:null});}
      if(a.name==='update_recipe'&&old){Object.assign(old,a.args.p_recipe,{id:old.id,created_at:old.created_at});return json(res,{data:old,error:null});}
      if(a.name==='create_recipe'){const r={...a.args.p_recipe,created_at:new Date().toISOString(),tag_ids:a.args.p_recipe.tag_ids??[]};recipes.push(r);return json(res,{data:r,error:null});}
      return json(res,{data:null,error:{message:'Syntetiskt anrop avvisat'}});}
    if(req.url?.startsWith('/functions/')||req.url?.startsWith('/rest/'))return json(res,{error:'Blockerat i testmiljön'},403);
    next();
  } catch {json(res,{ok:false,code:'SYNTHETIC_ERROR'},400);}
});}}],define:{'import.meta.env.VITE_SUPABASE_URL':JSON.stringify(origin),'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY':JSON.stringify('synthetic-publishable')},server:{host:'127.0.0.1',port:5174,strictPort:true},optimizeDeps:{noDiscovery:true,include:['react','react-dom','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime','react-router-dom']}});
async function close(){
  await server.close();
  const resolved = await realpath(cacheDir);
  if (resolved !== cacheDir || dirname(resolved) !== tempRoot || !basename(resolved).startsWith('kingas-3d4-vite-')) throw Error('Cache identity mismatch');
  await rm(resolved,{recursive:true,force:true});
}
process.once('SIGINT',()=>void close());process.once('SIGTERM',()=>void close());
try {await server.listen();console.log(`KINGAS_3D4_MANUAL_READY ${origin}/admin`);} catch(error){await close();throw error;}
