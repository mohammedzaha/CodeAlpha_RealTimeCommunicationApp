/**
 * Guards the login and register pages.
 * A signed-in user is redirected away. This is the single place that decides
 * where to go after signing in: back to the page that required auth, or home.
 */
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './context.js';

export default function GuestOnly() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="container muted">Loading...</p>;
  if (user) return <Navigate to={location.state?.from?.pathname ?? '/'} replace />;

  return <Outlet />;
}