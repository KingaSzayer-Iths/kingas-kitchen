
// src/components/ProtectedRoute/ProtectedRoute.tsx
import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

type ProtectedRouteProps = {
  children: ReactNode;
};

// Skyddar sidor som kräver administratörsbehörighet
export default function ProtectedRoute({
  children,
}: ProtectedRouteProps) {
  const { isAdmin, isLoading } = useAuth();

  // Väntar tills användarens session har kontrollerats
  if (isLoading) {
    return (
      <p role="status">
        Kontrollerar behörighet...
      </p>
    );
  }

  // Omdirigerar obehöriga användare till inloggningssidan
  if (!isAdmin) {
    return <Navigate to="/login" replace />;
  }

  // Visar innehållet för behörig administratör
  return <>{children}</>;
}
