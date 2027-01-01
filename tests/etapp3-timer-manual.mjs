import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const origin = 'http://127.0.0.1:5174';
const tempRoot = await realpath(tmpdir());
const cacheDir = await mkdtemp(join(tempRoot, 'kingas-3c-timer-vite-'));
const recipe = {
  id: 'synthetic-timer', slug: 'test-matlagningstimer', title: 'TEST – Matlagningstimer',
  category: 'Huvudrätter', subcategory: 'Pasta', difficulty: 'Lätt',
  description: 'Syntetiskt recept för verifiering av matlagningstimers.',
  prep_time_minutes: 5, cook_time_minutes: 35, total_time_minutes: 40, servings: 2,
  occasions: [], ingredients: [{ id: 'synthetic-pasta', name: 'Pasta', amount: 200, unit: 'g' }],
  instructions: [
    'Förvärm ugnen till 200°C och förbered 2 portioner.',
    'Grädda i mitten av ugnen i 25–30 minuter.',
    'Rör om i 10 sekunder och låt vila i 1 minut.',
    'Låt sjuda i 1 timme och 30 minuter.',
    'Smaka av och servera.',
  ],
  image_url: '/images/recipes/recipe-placeholder.png', image_alt: 'Syntetisk receptbild',
  is_featured: false, serving_tips: 'Servera direkt.', default_rating: null,
  created_at: '2027-01-01T12:00:00Z', tag_ids: [],
};
const mockSource = `
const recipes = ${JSON.stringify([recipe])};
export const supabase = {
  auth: {
    onAuthStateChange(callback) {
      queueMicrotask(() => callback('INITIAL_SESSION', null));
      return { data: { subscription: { unsubscribe() {} } } };
    },
    getSession: async () => ({ data: { session: null }, error: null }),
  },
  from(table) {
    let from = 0, to = 999;
    const query = {
      select() { return query; }, order() { return query; },
      range(start, end) { from = start; to = end; return query; },
      abortSignal() { return query; },
      then(resolve, reject) {
        const rows = table === 'recipes' ? recipes : [];
        return Promise.resolve({ data: rows.slice(from, to + 1), count: rows.length, error: null }).then(resolve, reject);
      }
    };
    return query;
  },
  rpc() { throw new Error('Skrivningar är spärrade i timer-testmiljön.'); },
};`;

const server = await createServer({
  configFile: false, envDir: false, cacheDir,
  plugins: [react(), {
    name: 'synthetic-timer-environment', enforce: 'pre',
    transform(code, id) {
      if (id.replaceAll('\\', '/').endsWith('/src/lib/supabase.ts')) return mockSource;
      if (id.replaceAll('\\', '/').endsWith('/src/lib/adminAuth.ts')) {
        return code.replace(/export const ADMIN_USER_ID = '[^']+'/, "export const ADMIN_USER_ID = '11111111-1111-4111-8111-111111111111'");
      }
    },
    configureServer(vite) {
      vite.middlewares.use((req, res, next) => {
        res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self' ws://127.0.0.1:5174; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; frame-src 'none'; form-action 'self'");
        if (req.url?.startsWith('/functions/') || req.url?.startsWith('/rest/') || req.url?.startsWith('/api/')) {
          res.statusCode = 403;
          return res.end('Blockerat i testmiljön');
        }
        next();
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
  if (resolved !== cacheDir || dirname(resolved) !== tempRoot || !basename(resolved).startsWith('kingas-3c-timer-vite-')) throw Error('Cache identity mismatch');
  await rm(resolved, { recursive: true, force: true });
}
process.once('SIGINT', () => void close());
process.once('SIGTERM', () => void close());
try {
  await server.listen();
  console.log(`KINGAS_3C_TIMER_MANUAL_READY ${origin}/recept/test-matlagningstimer`);
} catch (error) {
  await close();
  throw error;
}
