import { createManagementHandler } from './handler.ts';

function keyFromEnvironment(dictionaryName: string, legacyName: string): string {
  const dictionary = Deno.env.get(dictionaryName);
  if (dictionary) {
    const value = JSON.parse(dictionary)?.default;
    if (typeof value === 'string' && value) return value;
  }
  return Deno.env.get(legacyName) ?? '';
}

let handler: ReturnType<typeof createManagementHandler> | undefined;
try {
  handler = createManagementHandler({
    supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
    publishableKey: keyFromEnvironment('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'),
    serverKey: keyFromEnvironment('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'),
    adminUserId: Deno.env.get('RECIPE_IMAGE_ADMIN_USER_ID') ?? '',
    allowedOrigins: (Deno.env.get('RECIPE_IMAGE_ALLOWED_ORIGINS') ?? '').split(',').map(origin => origin.trim()).filter(Boolean),
  });
} catch {
  // Ofullständig konfiguration innebär att all bildhantering är spärrad.
}

Deno.serve(request => handler
  ? handler(request)
  : Response.json({ ok: false, code: 'UNAVAILABLE', message: 'Bildhanteringen är tillfälligt otillgänglig.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } }));
