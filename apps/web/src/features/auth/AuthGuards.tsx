import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '../../components/ui/Skeleton';
import { CommandPaletteProvider } from '../discovery/CommandPalette';
import { useAuth } from './AuthContext';

function AuthLoadingScreen() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-canvas px-4"
      role="status"
      aria-label="Checking session"
    >
      <div className="w-full max-w-sm space-y-3 rounded-lg border border-hairline bg-elevated p-6">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <AuthLoadingScreen />;
  }

  if (status === 'unauthenticated') {
    const nextPath = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(nextPath)}`} replace />;
  }

  return (
    <CommandPaletteProvider>
      <Outlet />
    </CommandPaletteProvider>
  );
}

export function PublicOnlyRoute() {
  const { status } = useAuth();

  if (status === 'loading') {
    return <AuthLoadingScreen />;
  }

  if (status === 'authenticated') {
    return <Navigate to="/app" replace />;
  }

  return (
    <CommandPaletteProvider>
      <Outlet />
    </CommandPaletteProvider>
  );
}
