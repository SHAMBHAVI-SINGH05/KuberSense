import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

// Wraps pages that need a logged-in user.
// Note: this is only for user experience. The real protection is on the
// server (requireAuth), because anyone can change frontend code in their browser.
export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <p className="p-8 text-slate-500">Loading…</p>;
  }

  if (!user) {
    // Remember where they wanted to go, so login can send them back there.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />; // render the protected child page
}
