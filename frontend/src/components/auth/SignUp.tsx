import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../services/api.service';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS, UserRole } from '../../config/roleAccess';
import styles from './SignUp.module.css';

interface SignUpFormData {
  name: string;
  surname: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: UserRole | '';
  phone: string;
  licenseNumber: string;
  specializationId: string;
}

interface SpecializationOption {
  id: number;
  name: string;
  description?: string;
}

const SELF_SIGNUP_ROLES: UserRole[] = [
  'director',
  'head_doctor',
  'doctor',
  'nurse',
  'receptionist'
];

export const SignUp: React.FC = () => {
  const navigate = useNavigate();
  const { setUser, setToken } = useAuth();
  const [formData, setFormData] = useState<SignUpFormData>({
    name: '',
    surname: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: '',
    phone: '',
    licenseNumber: '',
    specializationId: ''
  });
  const [specializations, setSpecializations] = useState<SpecializationOption[]>([]);
  const [isLoadingSpecializations, setIsLoadingSpecializations] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const isMedicalRole = formData.role === 'doctor' || formData.role === 'head_doctor';
  const selectedSpecialization = specializations.find(
    specialization => specialization.id === Number(formData.specializationId)
  );

  useEffect(() => {
    if (!isMedicalRole || specializations.length > 0) return;

    let isMounted = true;
    setIsLoadingSpecializations(true);
    apiClient.get('/api/specializations')
      .then(response => {
        if (isMounted) setSpecializations(response.data?.data ?? []);
      })
      .catch(() => {
        if (isMounted) setError('Impossibile caricare le specializzazioni mediche');
      })
      .finally(() => {
        if (isMounted) setIsLoadingSpecializations(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isMedicalRole, specializations.length]);

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validateForm = (): boolean => {
    if (!formData.role) {
      setError('Seleziona il tipo di utente con cui vuoi registrarti');
      return false;
    }

    if (!formData.name || formData.name.trim().length < 2) {
      setError('Il nome deve contenere almeno 2 caratteri');
      return false;
    }

    if (!formData.surname || formData.surname.trim().length < 2) {
      setError('Il cognome deve contenere almeno 2 caratteri');
      return false;
    }

    if (!formData.email || !validateEmail(formData.email)) {
      setError('Inserisci un indirizzo email valido');
      return false;
    }

    if (isMedicalRole) {
      if (!formData.phone || !/^[0-9+\- ]{7,20}$/.test(formData.phone)) {
        setError('Inserisci un numero di cellulare valido');
        return false;
      }

      if (!formData.licenseNumber || formData.licenseNumber.trim().length < 3) {
        setError('Inserisci un numero di licenza valido');
        return false;
      }

      if (!formData.specializationId) {
        setError('Seleziona la specializzazione medica');
        return false;
      }

    }

    if (!formData.password || formData.password.length < 8) {
      setError('La password deve essere lunga almeno 8 caratteri');
      return false;
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;
    if (!passwordRegex.test(formData.password)) {
      setError('La password deve contenere almeno una lettera maiuscola, una minuscola e un numero');
      return false;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Le password non coincidono');
      return false;
    }

    return true;
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
      ...(name === 'role' && value !== 'doctor' && value !== 'head_doctor'
        ? { phone: '', licenseNumber: '', specializationId: '' }
        : {})
    }));
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiClient.post('/api/auth/signup', {
        name: formData.name,
        surname: formData.surname,
        email: formData.email,
        password: formData.password,
        role: formData.role,
        ...(isMedicalRole ? {
          phone: formData.phone.trim(),
          licenseNumber: formData.licenseNumber.trim(),
          specializationId: Number(formData.specializationId)
        } : {})
      });

      if (response.data.success) {
        const { accessToken, user } = response.data.data;

        localStorage.setItem('accessToken', accessToken);
        localStorage.setItem('user', JSON.stringify(user));
        setToken(accessToken);
        setUser(user);

        navigate('/dashboard', { replace: true });
      }
    } catch (err: any) {
      const responseData = err.response?.data;
      const errorMessage = responseData?.details?.[0]
        || responseData?.message
        || responseData?.error
        || (err.request
          ? 'Server non raggiungibile. Verifica che il backend sia avviato.'
          : 'Registrazione fallita. Riprova.');
      setError(errorMessage);
      console.error('SignUp error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h1 className={styles.title}>Crea account</h1>
        <p className={styles.subtitle}>Scegli il tuo ruolo e accedi alla dashboard corretta</p>

        {error && (
          <div className={styles.errorAlert}>
            <span>⚠️ {error}</span>
            <button
              type="button"
              className={styles.errorClose}
              onClick={() => setError('')}
            >
              ✕
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formGroup}>
            <label htmlFor="role" className={styles.label}>
              Tipo di utente <span className={styles.required}>*</span>
            </label>
            <select
              id="role"
              name="role"
              value={formData.role}
              onChange={handleInputChange}
              className={styles.input}
              disabled={isLoading}
            >
              <option value="">Seleziona come vuoi registrarti</option>
              {SELF_SIGNUP_ROLES.map(role => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
            <p className={styles.roleHint}>
              Il ruolo scelto determina subito dashboard, menu e pagine accessibili.
            </p>
          </div>

          {isMedicalRole && (
            <div className={styles.doctorFields}>
              <p className={styles.doctorFieldsTitle}>Dati professionali del medico</p>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label htmlFor="phone" className={styles.label}>
                    Cellulare <span className={styles.required}>*</span>
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="+39 333 1234567"
                    className={styles.input}
                    disabled={isLoading}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label htmlFor="licenseNumber" className={styles.label}>
                    Numero di licenza <span className={styles.required}>*</span>
                  </label>
                  <input
                    type="text"
                    id="licenseNumber"
                    name="licenseNumber"
                    value={formData.licenseNumber}
                    onChange={handleInputChange}
                    placeholder="es. MED-12345"
                    className={styles.input}
                    disabled={isLoading}
                    maxLength={100}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="specializationId" className={styles.label}>
                  Specializzazione <span className={styles.required}>*</span>
                </label>
                <select
                  id="specializationId"
                  name="specializationId"
                  value={formData.specializationId}
                  onChange={handleInputChange}
                  className={styles.input}
                  disabled={isLoading || isLoadingSpecializations}
                >
                  <option value="">
                    {isLoadingSpecializations ? 'Caricamento...' : 'Seleziona specializzazione'}
                  </option>
                  {specializations.map(specialization => (
                    <option key={specialization.id} value={specialization.id}>
                      {specialization.name}
                    </option>
                  ))}
                </select>
                {selectedSpecialization?.description && (
                  <p className={styles.specializationDescription}>
                    {selectedSpecialization.description}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label htmlFor="name" className={styles.label}>
                Nome <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="Mario"
                className={styles.input}
                disabled={isLoading}
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="surname" className={styles.label}>
                Cognome <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                id="surname"
                name="surname"
                value={formData.surname}
                onChange={handleInputChange}
                placeholder="Rossi"
                className={styles.input}
                disabled={isLoading}
              />
            </div>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="email" className={styles.label}>
              Indirizzo email <span className={styles.required}>*</span>
            </label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              placeholder="mario.rossi@example.com"
              className={styles.input}
              disabled={isLoading}
            />
          </div>

          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label htmlFor="password" className={styles.label}>
                Password <span className={styles.required}>*</span>
              </label>
              <div className={styles.passwordWrapper}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="Min 8 caratteri, 1 maiuscola, 1 minuscola, 1 numero"
                  className={styles.input}
                  disabled={isLoading}
                />
                <button
                  type="button"
                  className={styles.togglePassword}
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isLoading}
                >
                  {showPassword ? '👁️‍🗨️' : '👁️'}
                </button>
              </div>
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="confirmPassword" className={styles.label}>
                Conferma password <span className={styles.required}>*</span>
              </label>
              <div className={styles.passwordWrapper}>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  id="confirmPassword"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  placeholder="Conferma la tua password"
                  className={styles.input}
                  disabled={isLoading}
                />
                <button
                  type="button"
                  className={styles.togglePassword}
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  disabled={isLoading}
                >
                  {showConfirmPassword ? '👁️‍🗨️' : '👁️'}
                </button>
              </div>
            </div>
          </div>

          <div className={styles.passwordInfo}>
            <p className={styles.infoTitle}>Requisiti password:</p>
            <ul className={styles.infoList}>
              <li>Almeno 8 caratteri</li>
              <li>Almeno una lettera maiuscola (A-Z)</li>
              <li>Almeno una lettera minuscola (a-z)</li>
              <li>Almeno un numero (0-9)</li>
            </ul>
          </div>

          <button
            type="submit"
            className={styles.submitButton}
            disabled={isLoading}
          >
            {isLoading ? '📝 Creazione account in corso...' : '✓ Crea account e accedi'}
          </button>
        </form>

        <div className={styles.footer}>
          <p>
            Hai già un account?{' '}
            <button
              type="button"
              className={styles.loginLink}
              onClick={() => navigate('/login')}
              disabled={isLoading}
            >
              Accedi
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SignUp;
