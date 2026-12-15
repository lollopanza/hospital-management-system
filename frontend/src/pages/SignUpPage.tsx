import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import SignUp from '../components/auth/SignUp';

/**
 * SignUp Page
 * Wrapper per il componente SignUp
 * Redirige a /dashboard se già autenticato
 */
const SignUpPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    // Se già autenticato, redirige a dashboard
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  return <SignUp />;
};

export default SignUpPage;
