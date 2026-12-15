import React, { useEffect, useState } from 'react';
import { Doctor, DoctorFormValues, Specialization } from '../../services/doctor.service';
import styles from './doctor.module.css';

interface DoctorFormProps {
  doctor?: Doctor | null;
  onSubmit: (values: DoctorFormValues) => Promise<void>;
  onCancel: () => void;
  specializations: Specialization[];
  isLoading: boolean;
}

const INITIAL_FORM: DoctorFormValues = {
  firstName: '',
  lastName: '',
  licenseNumber: '',
  specialization: '',
  specializationDescription: '',
  specializationId: undefined,
  email: '',
  phone: '',
  password: '',
  confirmPassword: ''
};

export const DoctorForm: React.FC<DoctorFormProps> = ({ doctor, onSubmit, onCancel, specializations, wards, isLoading }) => {
  const [values, setValues] = useState<DoctorFormValues>(INITIAL_FORM);
  useEffect(() => {
    if (doctor) {
      const nameParts = (doctor.name || '').trim().split(/\s+/).filter(Boolean);
      const firstName = doctor.firstName || nameParts[0] || '';
      const lastName = doctor.lastName || doctor.surname || (nameParts.length > 1 ? nameParts.slice(1).join(' ') : '');
      const specializationName =
        doctor.specialization?.name ||
        (typeof doctor.specialization === 'string' ? doctor.specialization : '') ||
        (doctor.specializationId ? specializations.find((spec) => spec.id === doctor.specializationId)?.name : '');

      setValues({
        firstName,
        lastName,
        licenseNumber: doctor.licenseNumber || (doctor as any).license_number || '',
        specializationId: doctor.specializationId || doctor.specialization?.id,
        specialization: specializationName,
        specializationDescription: '',
        email: doctor.email || '',
        phone: doctor.phone || '',
        password: '',
        confirmPassword: ''
      });
    } else {
      setValues(INITIAL_FORM);
    }
  }, [doctor, specializations]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = event.target;

    if (name === 'specialization') {
      const matchedSpecialization = specializations.find(
        spec => spec.name.trim().toLowerCase() === value.trim().toLowerCase()
      );
      setValues(prev => ({
        ...prev,
        specialization: value,
        specializationId: matchedSpecialization?.id,
        specializationDescription: ''
      }));
      return;
    }

    setValues((prev) => ({
      ...prev,
      [name]: name === 'specializationId' ? (value ? Number(value) : undefined) : value
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!doctor) {
      const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;
      if (!values.password || values.password.length < 8 || !passwordRegex.test(values.password)) {
        window.alert('La password deve avere almeno 8 caratteri, una maiuscola, una minuscola e un numero.');
        return;
      }
      if (values.password !== values.confirmPassword) {
        window.alert('Le password non coincidono.');
        return;
      }
    }

    const matchedSpecialization = specializations.find(
      spec => spec.name.trim().toLowerCase() === values.specialization?.trim().toLowerCase()
    );
    const submitValues: DoctorFormValues = {
      ...values,
      specializationId: matchedSpecialization?.id
    };

    await onSubmit(submitValues);
  };

  const matchedSpecialization = specializations.find(
    spec => spec.name.trim().toLowerCase() === values.specialization?.trim().toLowerCase()
  );
  const isNewSpecialization = Boolean(values.specialization?.trim() && !matchedSpecialization);

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2>{doctor ? 'Modifica medico' : 'Nuovo medico'}</h2>

      <label>
        Nome
        <input name="firstName" value={values.firstName} onChange={handleChange} required />
      </label>

      {matchedSpecialization?.description && (
        <p className={styles.specializationDescription}>
          {matchedSpecialization.description}
        </p>
      )}

      {isNewSpecialization && (
        <label>
          Descrizione della nuova specializzazione
          <textarea
            name="specializationDescription"
            value={values.specializationDescription || ''}
            onChange={handleChange}
            placeholder="Descrivi brevemente l'ambito clinico della specializzazione"
            rows={3}
            required
          />
        </label>
      )}

      <label>
        Cognome
        <input name="lastName" value={values.lastName} onChange={handleChange} required />
      </label>

      <label>
        Numero licenza
        <input name="licenseNumber" value={values.licenseNumber} onChange={handleChange} required />
      </label>

      <label>
        Specializzazione
        <input
          name="specialization"
          list="specializationList"
          value={values.specialization || ''}
          onChange={handleChange}
          placeholder="Scrivi la specializzazione o scegline una dalla lista"
          required
        />
        <datalist id="specializationList">
          {specializations.map((spec) => (
            <option key={spec.id} value={spec.name} />
          ))}
        </datalist>
      </label>

      <label>
        Email
        <input name="email" type="email" value={values.email} onChange={handleChange} required />
      </label>

      <label>
        Phone
        <input name="phone" type="tel" value={values.phone} onChange={handleChange} required />
      </label>

      {!doctor && (
        <>
          <label>
            Password iniziale
            <input
              name="password"
              type="password"
              value={values.password || ''}
              onChange={handleChange}
              autoComplete="new-password"
              required
            />
          </label>

          <label>
            Conferma password iniziale
            <input
              name="confirmPassword"
              type="password"
              value={values.confirmPassword || ''}
              onChange={handleChange}
              autoComplete="new-password"
              required
            />
          </label>

          <p className={styles.passwordHint}>
            Almeno 8 caratteri, una lettera maiuscola, una minuscola e un numero.
            Il medico potrà modificarla dopo l'accesso.
          </p>
        </>
      )}

      <div className={styles.formActions}>
        <button type="button" className={styles.secondaryButton} onClick={onCancel}>
          Annulla
        </button>
        <button type="submit" className={styles.primaryButton} disabled={isLoading}>
          {doctor ? 'Salva modifiche' : 'Crea medico'}
        </button>
      </div>
    </form>
  );
};

export default DoctorForm;
