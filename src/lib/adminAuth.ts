// src/lib/adminAuth.ts
// Gemensam hjälpfunktion för administratörsbehörighet utan duplicering av användar-ID
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';

// Administratörens unika användar-ID från Supabase
export const ADMIN_USER_ID = '5af2b254-8f7a-4dba-a3a8-694f05f40e81';

/**
 * Kontrollerar om ett användarobjekt tillhör applikationens administratör.
 */
export function isAdminUser(user: User | null | undefined): boolean {
  return user?.id === ADMIN_USER_ID;
}

/**
 * Kontrollerar att det finns en aktiv administratörssession innan skyddade anrop körs.
 * Slutgiltig behörighetskontroll sker alltid i databasens RLS-policyer och RPC-funktioner.
 */
export async function requireAdminSession(): Promise<Session> {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session || !isAdminUser(data.session.user)) {
    throw new Error('Administratörsbehörighet krävs.');
  }

  return data.session;
}
