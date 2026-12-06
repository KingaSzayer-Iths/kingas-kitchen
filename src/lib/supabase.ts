
// src/lib/supabase.ts
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

// Hämtar anslutningsuppgifter från miljövariabler
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Kontrollerar att nödvändiga miljövariabler finns
if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error('Supabase: Anslutningsuppgifter saknas i miljövariablerna.');
}

// Skapar och exporterar en gemensam, typad Supabase-klient
export const supabase = createClient<Database>(
  supabaseUrl,
  supabasePublishableKey
);
