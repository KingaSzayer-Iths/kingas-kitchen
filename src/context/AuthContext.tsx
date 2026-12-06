
// src/context/AuthContext.tsx
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

// Administratörens unika användar-ID från Supabase
const ADMIN_USER_ID = '5af2b254-8f7a-4dba-a3a8-694f05f40e81';

// Beskriver autentiseringens tillstånd och funktioner
type AuthContextType = {
  session: Session | null;
  user: User | null;
  isAdmin: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

// Skapar autentiseringens context
const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

// Tillhandahåller autentisering för applikationen
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Hämtar och bevakar användarens session
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession);
      setIsLoading(false);
    });

    // Avslutar prenumerationen när komponenten avmonteras
    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Kontrollerar om användaren är administratör
  const user = session?.user ?? null;
  const isAdmin = user?.id === ADMIN_USER_ID;

  // Loggar in administratören med e-post och lösenord
  async function signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }

    // Nekar inloggning för andra användare
    if (data.user?.id !== ADMIN_USER_ID) {
      const { error: signOutError } = await supabase.auth.signOut();

      if (signOutError) {
        throw signOutError;
      }

      throw new Error('Du har inte administratörsbehörighet.');
    }
  }

  // Loggar ut användaren
  async function signOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      throw error;
    }
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        isAdmin,
        isLoading,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Gör autentisering tillgänglig i andra komponenter
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth måste användas inom AuthProvider.');
  }

  return context;
}
