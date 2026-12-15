import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Login } from '../components/auth/Login';

/**
 * Login Page
 * - Displays login form
 * - Redirects to dashboard if already authenticated
 */
export const LoginPage: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: 'linear-gradient(145deg, #e8ecf8 0%, #dcebe5 100%)'
      }}>
        <div style={{
          color: 'var(--color-primary-hover)',
          fontSize: '18px'
        }}>
          Caricamento...
        </div>
      </div>
    );
  }

  // Redirect to dashboard if already authenticated
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Login />;
};

export default LoginPage;
