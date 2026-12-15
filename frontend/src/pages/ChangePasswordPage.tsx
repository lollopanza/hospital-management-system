import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../services/api.service';
import styles from './ChangePasswordPage.module.css';

export const ChangePasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;
    if (newPassword.length < 8 || !passwordRegex.test(newPassword)) {
      setError('La nuova password deve avere almeno 8 caratteri, una maiuscola, una minuscola e un numero.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Le nuove password non coincidono.');
      return;
    }
    if (currentPassword === newPassword) {
      setError('La nuova password deve essere diversa da quella attuale.');
      return;
    }

    try {
      setIsLoading(true);
      await apiClient.post('/api/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMessage('Password modificata correttamente.');
    } catch (err: any) {
      const data = err.response?.data;
      setError(data?.details?.[0] || data?.message || 'Impossibile modificare la password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <form className={styles.card} onSubmit={handleSubmit}>
        <h1>Modifica password</h1>
        <p className={styles.subtitle}>Scegli una nuova password personale per il tuo account.</p>

        {error && <div className={styles.error}>{error}</div>}
        {message && <div className={styles.success}>{message}</div>}

        <label>
          Password attuale
          <input
            type="password"
            value={currentPassword}
            onChange={event => setCurrentPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>

        <label>
          Nuova password
          <input
            type="password"
            value={newPassword}
            onChange={event => setNewPassword(event.target.value)}
            autoComplete="new-password"
            required
          />
        </label>

        <label>
          Conferma nuova password
          <input
            type="password"
            value={confirmPassword}
            onChange={event => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            required
          />
        </label>

        <p className={styles.hint}>Almeno 8 caratteri, una maiuscola, una minuscola e un numero.</p>

        <div className={styles.actions}>
          <button type="button" className={styles.secondary} onClick={() => navigate('/dashboard')}>
            Torna alla dashboard
          </button>
          <button type="submit" className={styles.primary} disabled={isLoading}>
            {isLoading ? 'Salvataggio...' : 'Modifica password'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ChangePasswordPage;
