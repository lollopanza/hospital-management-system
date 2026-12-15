import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { canAccessPath, normalizeRole, UserRole } from '../../config/roleAccess';
import AppShell from '../common/AppShell';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRoles?: UserRole[];
}

/**
 * Protected Route Component
 * - Redirects to login if not authenticated
 * - Blocks pages that are not available for the current user role
 * - Shows loading state while auth state is being determined
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredRoles = []
}) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: '#f5f5f5'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            fontSize: '18px',
            color: '#666',
            marginBottom: '20px'
          }}>
            Loading...
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const userRole = normalizeRole(user?.role);
  const inactiveDoctorPaths = ['/dashboard', '/patients', '/admissions', '/visits', '/exams'];
  if (user?.isInactiveDoctor && !inactiveDoctorPaths.includes(location.pathname)) {
    return <Navigate to="/dashboard" replace />;
  }
  const routeRoles = requiredRoles.length > 0 ? requiredRoles : [];
  const isAllowed = routeRoles.length > 0
    ? !!userRole && routeRoles.includes(userRole)
    : canAccessPath(user?.role, location.pathname);

  if (!isAllowed) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: '#f5f5f5'
      }}>
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <h1 style={{ color: '#d32f2f', marginBottom: '10px' }}>
            Accesso negato
          </h1>
          <p style={{ color: '#666', marginBottom: '20px' }}>
            Il tuo ruolo non dispone dei permessi per accedere a questa pagina.
          </p>
          <a href="/dashboard" style={{
            color: 'var(--color-primary)',
            textDecoration: 'none',
            fontWeight: 600
          }}>
            Torna alla dashboard
          </a>
        </div>
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
};

export default ProtectedRoute;
