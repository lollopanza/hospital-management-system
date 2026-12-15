import React, { useState, useEffect, useContext } from 'react';
import PatientService, { Patient, CreatePatientPayload } from '../services/patient.service';
import { PatientList } from '../components/patient/PatientList';
import { PatientForm } from '../components/patient/PatientForm';
import { PatientDetail } from '../components/patient/PatientDetail';
import { PatientSearch } from '../components/patient/PatientSearch';
import { AuthContext } from '../context/AuthContext';
import styles from './PatientPage.module.css';

type ViewMode = 'list' | 'form' | 'detail';

export const PatientPage: React.FC = () => {
  const { user } = useContext(AuthContext);
  const canDeletePatient = user?.role === 'admin' || user?.role === 'director';
  const isReadOnly = Boolean(user?.isInactiveDoctor);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [filteredPatients, setFilteredPatients] = useState<Patient[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedPatient, setSelectedPatient] = useState<Patient | undefined>();

  // Load patients on mount
  useEffect(() => {
    loadPatients();
  }, []);

  // Update filtered patients when patients or search changes
  useEffect(() => {
    setFilteredPatients(patients);
  }, [patients]);

  const loadPatients = async () => {
    try {
      setIsLoading(true);
      setError('');
      const data = await PatientService.getAllPatients();
      setPatients(data);
    } catch (err) {
      setError('Impossibile caricare i pazienti');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = async (query: string) => {
    if (!query) {
      setFilteredPatients(patients);
      return;
    }

    try {
      setIsLoading(true);
      const results = await PatientService.searchPatients(query);
      setFilteredPatients(results);
    } catch (err) {
      console.error('Search failed:', err);
      setFilteredPatients([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateClick = () => {
    setSelectedPatient(undefined);
    setViewMode('form');
  };

  const handleEditClick = (patient: Patient) => {
    setSelectedPatient(patient);
    setViewMode('form');
  };

  const handleViewClick = (patient: Patient) => {
    setSelectedPatient(patient);
    setViewMode('detail');
  };

  const handleFormSubmit = async (data: CreatePatientPayload) => {
    try {
      setIsLoading(true);
      setError('');

      if (selectedPatient) {
        // Update existing patient
        const updated = await PatientService.updatePatient(selectedPatient.id, data);
        setPatients(patients.map(p => p.id === updated.id ? updated : p));
      } else {
        // Create new patient
        const created = await PatientService.createPatient(data);
        setPatients([...patients, created]);
      }

      setViewMode('list');
      setSelectedPatient(undefined);
    } catch (err) {
      const apiMessage = (err as any)?.response?.data?.message;
      setError(apiMessage || (err instanceof Error ? err.message : 'Impossibile salvare il paziente'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteClick = async (id: number) => {
    try {
      setIsLoading(true);
      setError('');
      await PatientService.deletePatient(id);
      setPatients(patients.filter(p => p.id !== id));
    } catch (err) {
      setError('Impossibile eliminare il paziente');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFormCancel = () => {
    setViewMode('list');
    setSelectedPatient(undefined);
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)', padding: '24px 20px 36px' }}>
      <style>{`
        * { box-sizing: border-box; }
        .page-card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 20px; box-shadow: var(--shadow-card); }
      `}</style>
      <div style={{ maxWidth: 1400, margin: '0 auto' }}>
        <div className="page-card" style={{ padding: '28px 30px' }}>
          <div className={styles.header}>
            <div>
              <h1 className={styles.title}>Gestione Pazienti</h1>
              <p className={styles.subtitle}>
                {isReadOnly
                  ? 'Consulta i pazienti assegnati prima della disattivazione'
                  : 'Gestisci cartelle cliniche e informazioni mediche'}
              </p>
            </div>
            {viewMode === 'list' && !isReadOnly && (
              <button className={styles.createButton} onClick={handleCreateClick}>
                ➕ Nuovo paziente
              </button>
            )}
          </div>

      {error && (
        <div className={styles.errorAlert}>
          ⚠️ {error}
          <button className={styles.closeError} onClick={() => setError('')}>✕</button>
        </div>
      )}

      {viewMode === 'list' && (
        <>
          <PatientSearch onSearch={handleSearch} isLoading={isLoading} />
          <PatientList
            patients={filteredPatients}
            isLoading={isLoading}
            onEdit={isReadOnly ? undefined : handleEditClick}
            onDelete={canDeletePatient ? handleDeleteClick : undefined}
            onView={handleViewClick}
          />
        </>
      )}

      {viewMode === 'form' && (
        <div className={styles.formContainer}>
          <PatientForm
            patient={selectedPatient}
            onSubmit={handleFormSubmit}
            onCancel={handleFormCancel}
            isLoading={isLoading}
          />
        </div>
      )}

      {viewMode === 'detail' && selectedPatient && (
        <PatientDetail
          patient={selectedPatient}
          onEdit={isReadOnly ? undefined : () => {
            setViewMode('form');
          }}
          onClose={() => {
            setViewMode('list');
            setSelectedPatient(undefined);
          }}
          isLoading={isLoading}
        />
      )}
        </div>
      </div>
    </div>
  );
};

export default PatientPage;
