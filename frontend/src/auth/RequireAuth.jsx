/**
 * Guards pages that need a signed-in user.
 * Anonymous visitors are sent to /login and returned to the page they asked for.
 */
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './context.js';

export default function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="container muted">Loading...</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;

  return <Outlet />;
}