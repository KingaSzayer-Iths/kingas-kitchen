import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { importRecipeFromExternalUrl } from './server/importRecipeCore.ts';

/**
 * Lokal Vite dev-middleware för /api/import-recipe så att receptimporten
 * fungerar direkt via `npm run dev` med samma logik som Netlify Functions.
 */
function localRecipeImportPlugin(): Plugin {
  return {
    name: 'local-recipe-import-api',
    configureServer(server) {
      server.middlewares.use('/api/import-recipe', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: false,
              code: 'METHOD_NOT_ALLOWED',
              message: 'Endast POST-anrop är tillåtna.',
            })
          );
          return;
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;

        req.on('data', (chunk: Buffer) => {
          totalBytes += chunk.length;
          if (totalBytes > 16 * 1024) {
            res.statusCode = 413;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                ok: false,
                code: 'INVALID_REQUEST',
                message: 'Förfrågan är för stor.',
              })
            );
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });

        req.on('end', async () => {
          if (res.writableEnded) return;

          try {
            const rawBody = Buffer.concat(chunks).toString('utf-8');
            const parsed = JSON.parse(rawBody) as { url?: unknown };
            const targetUrl = typeof parsed?.url === 'string' ? parsed.url : '';

            const result = await importRecipeFromExternalUrl(targetUrl);
            res.statusCode = result.ok ? 200 : result.status;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify(result));
          } catch {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                ok: false,
                code: 'INVALID_REQUEST',
                message: 'Ogiltig JSON i förfrågan.',
              })
            );
          }
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localRecipeImportPlugin()],
});
