import React, { useState, useEffect } from 'react';
import PatientService, { Patient, CreatePatientPayload } from '../../services/patient.service';
import styles from './PatientForm.module.css';

const MIN_PATIENT_BIRTH_DATE = '1900-01-01';

function formatDateForInput(date?: string | Date | null): string {
  if (!date) return '';
  const parsed = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

function formatDateTimeForInput(date?: string | Date | null): string {
  if (!date) return '';
  const parsed = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return '';
  const offset = parsed.getTimezoneOffset() * 60_000;
  return new Date(parsed.getTime() - offset).toISOString().slice(0, 16);
}

function digitsOnly(value: unknown): string {
  if (value === undefined || value === null) return '';
  return String(value).replace(/\D/g, '');
}

interface PatientFormProps {
  patient?: Patient;
  onSubmit: (data: CreatePatientPayload) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

export const PatientForm: React.FC<PatientFormProps> = ({
  patient,
  onSubmit,
  onCancel,
  isLoading = false
}) => {
  const isEdit = Boolean(patient);

  const [formData, setFormData] = useState<CreatePatientPayload>({
    name: '',
    surname: '',
    dateOfBirth: '',
    gender: 'M',
    fiscalCode: '',
    nationality: '',
    phone: '',
    email: '',
    status: 'Attivo',
    bloodType: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    anamnesis: {
      allergies: '',
      allergyReaction: '',
      allergySeverity: 'unknown',
      allergyStatus: 'active',
      chronicConditions: '',
      conditionCode: '',
      conditionDiagnosedAt: '',
      conditionStatus: 'active',
      conditionNotes: '',
      surgicalProcedures: '',
      procedurePerformedAt: '',
      procedureOutcome: '',
      procedureNotes: '',
      permanentMedications: '',
      medicationDosage: '',
      medicationFrequency: '',
      medicationStartedAt: '',
      medicationEndedAt: '',
      medicationStatus: 'active',
      familyHistory: ''
    }
  });

  const [error, setError] = useState('');
  const [, setTouched] = useState<Set<string>>(new Set());

  useEffect(() => {
    let isMounted = true;

    if (patient) {
      setFormData({
        name: patient.name || '',
        surname: patient.surname || '',
        dateOfBirth: formatDateForInput(patient.dateOfBirth || patient.date_of_birth),
        gender: patient.gender || 'M',
        fiscalCode: patient.fiscalCode || patient.fiscal_code || '',
        nationality: patient.nationality || '',
        phone: digitsOnly(patient.phone),
        email: patient.email || '',
        status: (patient as any).status || 'Attivo',
        bloodType: (patient as any).bloodType || (patient as any).blood_type || '',
        emergencyContactName:
          (patient as any).emergencyContactName ||
          (patient as any).emergency_contact_name ||
          '',
        emergencyContactPhone: digitsOnly(
          (patient as any).emergencyContactPhone ||
            (patient as any).emergency_contact_phone
        ),
        anamnesis: undefined
      });

      PatientService.getPatientClinicalHistory(patient.id)
        .then(history => {
          if (!isMounted) return;
          const latestProcedure = history.procedures?.[0];
          setFormData(current => ({
            ...current,
            anamnesis: {
              allergies: history.anamnesis?.allergies || '',
              allergyReaction: history.anamnesis?.allergyReaction || '',
              allergySeverity: history.anamnesis?.allergySeverity || 'unknown',
              allergyStatus: history.anamnesis?.allergyStatus || 'active',
              chronicConditions: history.anamnesis?.chronicConditions || '',
              conditionCode: history.anamnesis?.conditionCode || '',
              conditionDiagnosedAt: formatDateForInput(history.anamnesis?.conditionDiagnosedAt),
              conditionStatus: history.anamnesis?.conditionStatus || 'active',
              conditionNotes: history.anamnesis?.conditionNotes || '',
              surgicalProcedures: history.anamnesis?.surgicalProcedures || latestProcedure?.procedureName || '',
              procedurePerformedAt: formatDateTimeForInput(history.anamnesis?.procedurePerformedAt || latestProcedure?.performedAt),
              procedureDoctorId: history.anamnesis?.procedureDoctorId || latestProcedure?.doctorId,
              procedureOutcome: history.anamnesis?.procedureOutcome || latestProcedure?.outcome || '',
              procedureNotes: history.anamnesis?.procedureNotes || latestProcedure?.notes || '',
              permanentMedications: history.anamnesis?.permanentMedications || '',
              medicationDosage: history.anamnesis?.medicationDosage || '',
              medicationFrequency: history.anamnesis?.medicationFrequency || '',
              medicationStartedAt: formatDateForInput(history.anamnesis?.medicationStartedAt),
              medicationEndedAt: formatDateForInput(history.anamnesis?.medicationEndedAt),
              medicationStatus: history.anamnesis?.medicationStatus || 'active',
              familyHistory: history.anamnesis?.familyHistory || ''
            }
          }));
        })
        .catch(() => {
          if (isMounted) setError('Impossibile caricare l\'anamnesi del paziente');
        });
    }

    return () => {
      isMounted = false;
    };
  }, [patient]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    const normalizedValue =
      name === 'fiscalCode'
        ? value.toUpperCase()
        : name === 'emergencyContactPhone' || name === 'phone'
        ? digitsOnly(value)
        : value;

    setFormData(prev => ({
      ...prev,
      [name]: normalizedValue
    }));
  };

  const handleBlur = (
    e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setTouched(prev => new Set(prev).add(e.target.name));
  };

  const handleAnamnesisChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      anamnesis: {
        ...prev.anamnesis,
        [name]: name === 'procedureDoctorId' && value ? Number(value) : value
      }
    }));
  };

  const validateForm = (): boolean => {
    if (
      formData.dateOfBirth &&
      formData.dateOfBirth < MIN_PATIENT_BIRTH_DATE
    ) {
      setError('La data di nascita non può essere precedente al 1° gennaio 1900');
      return false;
    }

    const procedurePerformedAt = formData.anamnesis?.procedurePerformedAt;
    const procedureName = formData.anamnesis?.surgicalProcedures?.trim();
    const hasProcedureDetails = Boolean(
      procedurePerformedAt ||
      formData.anamnesis?.procedureDoctorId ||
      formData.anamnesis?.procedureOutcome?.trim() ||
      formData.anamnesis?.procedureNotes?.trim()
    );

    if (hasProcedureDetails && !procedureName) {
      setError('Indicare il nome dell’intervento prima di compilare data, medico, esito o note');
      return false;
    }

    if (
      procedurePerformedAt &&
      formData.dateOfBirth &&
      procedurePerformedAt.slice(0, 10) < formData.dateOfBirth
    ) {
      setError('La data dell’intervento non può essere precedente alla data di nascita del paziente');
      return false;
    }

    if (!isEdit) {
      if (!formData.name || formData.name.trim().length < 2) {
        setError('Il nome è obbligatorio e deve contenere almeno 2 caratteri');
        return false;
      }

      if (!formData.surname || formData.surname.trim().length < 2) {
        setError('Il cognome è obbligatorio e deve contenere almeno 2 caratteri');
        return false;
      }

      if (!formData.dateOfBirth) {
        setError('La data di nascita è obbligatoria');
        return false;
      }

      if (!formData.gender) {
        setError('Il sesso è obbligatorio');
        return false;
      }

      if (!formData.fiscalCode || formData.fiscalCode.length !== 16) {
        setError('Il codice fiscale è obbligatorio e deve essere lungo 16 caratteri');
        return false;
      }
    }

    if (formData.fiscalCode && formData.fiscalCode.length !== 16) {
      setError('Il codice fiscale deve essere lungo 16 caratteri');
      return false;
    }

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setError('Inserisci un indirizzo email valido');
      return false;
    }

    if (formData.phone && !/^\d{10,}$/.test(digitsOnly(formData.phone))) {
      setError('Il numero di telefono deve avere almeno 10 cifre');
      return false;
    }

    if (
      formData.emergencyContactPhone &&
      !/^\d+$/.test(digitsOnly(formData.emergencyContactPhone))
    ) {
      setError('Il telefono di emergenza può contenere solo cifre');
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!validateForm()) {
      return;
    }

    try {
      await onSubmit(formData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save patient');
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2 className={styles.title}>
        {patient ? 'Modifica paziente' : 'Nuovo paziente'}
      </h2>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Nome *</label>
          <input
            type="text"
            name="name"
            className={styles.input}
            value={formData.name}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={isLoading}
            required={!isEdit}
          />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>Cognome *</label>
          <input
            type="text"
            name="surname"
            className={styles.input}
            value={formData.surname}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={isLoading}
            required={!isEdit}
          />
        </div>
      </div>

      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Data di nascita *</label>
          <input
            type="date"
            name="dateOfBirth"
            className={styles.input}
            value={formData.dateOfBirth}
            onChange={handleChange}
            onBlur={handleBlur}
            min={MIN_PATIENT_BIRTH_DATE}
            disabled={isLoading}
            required={!isEdit}
          />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>Sesso{!isEdit ? ' *' : ''}</label>
          <select
            name="gender"
            className={styles.input}
            value={formData.gender}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={isLoading}
            required={!isEdit}
          >
            <option value="M">Maschio</option>
            <option value="F">Femmina</option>
            <option value="Other">Altro</option>
          </select>
        </div>
      </div>

      <div className={styles.formGroup}>
        <label className={styles.label}>Codice fiscale{!isEdit ? ' *' : ''}</label>
        <input
          type="text"
          name="fiscalCode"
          className={styles.input}
          value={formData.fiscalCode}
          onChange={handleChange}
          onBlur={handleBlur}
          disabled={isLoading}
          placeholder="16 caratteri (es. RSSMRA80A01F205X)"
          maxLength={16}
          required={!isEdit}
        />
      </div>

      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Nazionalità</label>
          <input
            type="text"
            name="nationality"
            className={styles.input}
            value={formData.nationality || ''}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={isLoading}
            placeholder="e.g., Italian"
          />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>Email</label>
          <input
            type="email"
            name="email"
            className={styles.input}
            value={formData.email || ''}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={isLoading}
          />
        </div>
      </div>

      <hr style={{ margin: '24px 0', border: 'none', borderTop: '1px solid #e5e7eb' }} />
      <h3 style={{ margin: '20px 0 16px', color: '#1f2937', fontSize: '16px', fontWeight: '600' }}>
        Informazioni mediche
      </h3>

      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Stato</label>
          <select
            name="status"
            className={styles.input}
            value={formData.status || 'Attivo'}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={isLoading}
          >
            <option value="Attivo">Attivo</option>
            <option value="Inattivo">Inattivo</option>
            <option value="Deceduto">Deceduto</option>
          </select>
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>Gruppo sanguigno</label>
          <select
            name="bloodType"
            className={styles.input}
            value={formData.bloodType || ''}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={isLoading}
          >
            <option value="">Seleziona gruppo sanguigno</option>
            <option value="O-">O-</option>
            <option value="O+">O+</option>
            <option value="A-">A-</option>
            <option value="A+">A+</option>
            <option value="B-">B-</option>
            <option value="B+">B+</option>
            <option value="AB-">AB-</option>
            <option value="AB+">AB+</option>
          </select>
        </div>
      </div>

      <div className={styles.formGroup}>
        <label className={styles.label}>Sintesi anamnestica</label>
        <textarea
          name="familyHistory"
          className={styles.input}
          value={formData.anamnesis?.familyHistory || ''}
          onChange={handleAnamnesisChange}
          onBlur={handleBlur}
          disabled={isLoading}
          placeholder="Breve riepilogo della storia clinica del paziente..."
          rows={4}
        />
      </div>

      <div className={styles.formGroup}>
        <label className={styles.label}>Allergie</label>
        <textarea
          name="allergies"
          className={styles.input}
          value={formData.anamnesis?.allergies || ''}
          onChange={handleAnamnesisChange}
          onBlur={handleBlur}
          disabled={isLoading}
          placeholder="Allergie e intolleranze note..."
          rows={4}
        />
      </div>

      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Reazione allergica</label>
          <input name="allergyReaction" className={styles.input} value={formData.anamnesis?.allergyReaction || ''} onChange={handleAnamnesisChange} disabled={isLoading} placeholder="Es. orticaria, difficoltà respiratoria" />
        </div>
        <div className={styles.formGroup}>
          <label className={styles.label}>Gravità allergia</label>
          <select name="allergySeverity" className={styles.input} value={formData.anamnesis?.allergySeverity || 'unknown'} onChange={handleAnamnesisChange} disabled={isLoading}>
            <option value="unknown">Non specificata</option>
            <option value="mild">Lieve</option>
            <option value="moderate">Moderata</option>
            <option value="severe">Grave</option>
            <option value="critical">Critica</option>
          </select>
        </div>
      </div>
      <div className={styles.formGroup}>
        <label className={styles.label}>Stato allergia</label>
        <select name="allergyStatus" className={styles.input} value={formData.anamnesis?.allergyStatus || 'active'} onChange={handleAnamnesisChange} disabled={isLoading}>
          <option value="active">Attiva</option>
          <option value="resolved">Risolta</option>
          <option value="entered_in_error">Inserita per errore</option>
        </select>
      </div>

      <h3 className={styles.sectionTitle}>Anamnesi dettagliata</h3>
      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Patologie croniche</label>
          <textarea
            name="chronicConditions"
            className={styles.input}
            value={formData.anamnesis?.chronicConditions || ''}
            onChange={handleAnamnesisChange}
            onBlur={handleBlur}
            disabled={isLoading}
            placeholder="Diabete, ipertensione, cardiopatie..."
            rows={4}
          />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>Nome intervento</label>
          <textarea
            name="surgicalProcedures"
            className={styles.input}
            value={formData.anamnesis?.surgicalProcedures || ''}
            onChange={handleAnamnesisChange}
            onBlur={handleBlur}
            disabled={isLoading}
            placeholder="Es. appendicectomia"
            required={Boolean(
              formData.anamnesis?.procedurePerformedAt ||
              formData.anamnesis?.procedureDoctorId ||
              formData.anamnesis?.procedureOutcome?.trim() ||
              formData.anamnesis?.procedureNotes?.trim()
            )}
            rows={4}
          />
        </div>
      </div>

      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Codice patologia</label>
          <input name="conditionCode" className={styles.input} value={formData.anamnesis?.conditionCode || ''} onChange={handleAnamnesisChange} disabled={isLoading} placeholder="Es. ICD-10" />
        </div>
        <div className={styles.formGroup}>
          <label className={styles.label}>Stato patologia</label>
          <select name="conditionStatus" className={styles.input} value={formData.anamnesis?.conditionStatus || 'active'} onChange={handleAnamnesisChange} disabled={isLoading}>
            <option value="active">Attiva</option>
            <option value="resolved">Risolta</option>
            <option value="inactive">Inattiva</option>
          </select>
        </div>
      </div>
      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Data diagnosi</label>
          <input type="date" name="conditionDiagnosedAt" className={styles.input} value={formData.anamnesis?.conditionDiagnosedAt || ''} onChange={handleAnamnesisChange} disabled={isLoading} />
        </div>
        <div className={styles.formGroup}>
          <label className={styles.label}>Data risoluzione</label>
        </div>
      </div>
      <div className={styles.formGroup}>
        <label className={styles.label}>Note sulla patologia</label>
        <textarea name="conditionNotes" className={styles.input} value={formData.anamnesis?.conditionNotes || ''} onChange={handleAnamnesisChange} disabled={isLoading} rows={2} />
      </div>

      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Data e ora intervento</label>
          <input type="datetime-local" name="procedurePerformedAt" className={styles.input} value={formData.anamnesis?.procedurePerformedAt || ''} onChange={handleAnamnesisChange} min={formData.dateOfBirth ? `${formData.dateOfBirth}T00:00` : undefined} disabled={isLoading} />
        </div>
        <div className={styles.formGroup}>
          <label className={styles.label}>ID medico intervento</label>
          <input type="number" min="1" name="procedureDoctorId" className={styles.input} value={formData.anamnesis?.procedureDoctorId || ''} onChange={handleAnamnesisChange} disabled={isLoading} placeholder="Opzionale" />
        </div>
      </div>
      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Esito intervento</label>
          <input name="procedureOutcome" className={styles.input} value={formData.anamnesis?.procedureOutcome || ''} onChange={handleAnamnesisChange} disabled={isLoading} />
        </div>
        <div className={styles.formGroup}>
          <label className={styles.label}>Note intervento</label>
          <input name="procedureNotes" className={styles.input} value={formData.anamnesis?.procedureNotes || ''} onChange={handleAnamnesisChange} disabled={isLoading} />
        </div>
      </div>

      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Terapie permanenti</label>
          <textarea
            name="permanentMedications"
            className={styles.input}
            value={formData.anamnesis?.permanentMedications || ''}
            onChange={handleAnamnesisChange}
            onBlur={handleBlur}
            disabled={isLoading}
            placeholder="Farmaco, dosaggio e frequenza..."
            rows={4}
          />
        </div>
      </div>

      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Dosaggio</label>
          <input name="medicationDosage" className={styles.input} value={formData.anamnesis?.medicationDosage || ''} onChange={handleAnamnesisChange} disabled={isLoading} placeholder="Es. 500 mg" />
        </div>
        <div className={styles.formGroup}>
          <label className={styles.label}>Frequenza</label>
          <input name="medicationFrequency" className={styles.input} value={formData.anamnesis?.medicationFrequency || ''} onChange={handleAnamnesisChange} disabled={isLoading} placeholder="Es. due volte al giorno" />
        </div>
      </div>
      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Inizio terapia</label>
          <input type="date" name="medicationStartedAt" className={styles.input} value={formData.anamnesis?.medicationStartedAt || ''} onChange={handleAnamnesisChange} disabled={isLoading} />
        </div>
        <div className={styles.formGroup}>
          <label className={styles.label}>Fine terapia</label>
          <input type="date" name="medicationEndedAt" className={styles.input} value={formData.anamnesis?.medicationEndedAt || ''} onChange={handleAnamnesisChange} disabled={isLoading} />
        </div>
      </div>
      <div className={styles.formGroup}>
        <label className={styles.label}>Stato terapia</label>
        <select name="medicationStatus" className={styles.input} value={formData.anamnesis?.medicationStatus || 'active'} onChange={handleAnamnesisChange} disabled={isLoading}>
          <option value="active">Attiva</option>
          <option value="completed">Completata</option>
          <option value="suspended">Sospesa</option>
        </select>
      </div>

      <div className={styles.twoColumn}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Nome contatto di emergenza</label>
          <input
            type="text"
            name="emergencyContactName"
            className={styles.input}
            value={formData.emergencyContactName || ''}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={isLoading}
            placeholder="Nome completo"
          />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label}>Telefono contatto di emergenza</label>
          <input
            type="text"
            inputMode="numeric"
            pattern="\d*"
            name="emergencyContactPhone"
            className={styles.input}
            value={formData.emergencyContactPhone || ''}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={isLoading}
            placeholder="Numero di telefono"
          />
        </div>
      </div>

      <div className={styles.formGroup}>
        <label className={styles.label}>Telefono</label>
        <input
          type="tel"
          name="phone"
          className={styles.input}
          value={formData.phone || ''}
          onChange={handleChange}
          onBlur={handleBlur}
          disabled={isLoading}
          placeholder="Telefono"
        />
      </div>

      <div className={styles.actions}>
        <button
          type="submit"
          className={styles.submitButton}
          disabled={isLoading}
        >
          {isLoading ? 'Salvataggio...' : patient ? 'Aggiorna paziente' : 'Crea paziente'}
        </button>
        <button
          type="button"
          className={styles.cancelButton}
          onClick={onCancel}
          disabled={isLoading}
        >
          Annulla
        </button>
      </div>
    </form>
  );
};

export default PatientForm;
