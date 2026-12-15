import React, { useState } from 'react';
import { useDoctor } from '../hooks/useDoctor';
import { DoctorForm } from '../components/doctor/DoctorForm';
import { DoctorList } from '../components/doctor/DoctorList';
import { DoctorDetail } from '../components/doctor/DoctorDetail';
import styles from '../components/doctor/doctor.module.css';
import { useAuth } from '../hooks/useAuth';

const DoctorPage: React.FC = () => {
  const { user } = useAuth();
  const canCreateDoctor = user?.role === 'admin';
  const {
    doctors,
    specializations,
    selectedDoctor,
    isLoading,
    error,
    selectDoctor,
    createDoctor,
    updateDoctor,
    deleteDoctor,
    updateDoctorStatus,
    refreshDoctors
  } = useDoctor();

  const [isEditing, setIsEditing] = useState(false);
  const [activeDoctorId, setActiveDoctorId] = useState<number | null>(null);

  const handleCreateClick = () => {
    setActiveDoctorId(null);
    setIsEditing(true);
  };

  const handleEditClick = async (doctor: { id: number }) => {
    setActiveDoctorId(doctor.id);
    setIsEditing(true);

    if (selectedDoctor?.id !== doctor.id) {
      await selectDoctor(doctor.id);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setActiveDoctorId(null);
  };

  const handleFormSubmit = async (values: any) => {
    if (activeDoctorId) {
      await updateDoctor(activeDoctorId, values);
    } else {
      await createDoctor(values);
    }

    await refreshDoctors();

    setIsEditing(false);
    setActiveDoctorId(null);
  };

  const handleSelect = async (doctor: any) => {
    await selectDoctor(doctor.id);
  };

  const handleDelete = async (doctor: any) => {
    if (window.confirm('Eliminare questo medico?')) {
      try {
        await deleteDoctor(doctor.id);
        if (selectedDoctor?.id === doctor.id) {
          setActiveDoctorId(null);
        }
      } catch {
        // The hook already exposes the API error through the page notification.
      }
    }
  };

  const handleToggleStatus = async (doctor: any) => {
    const currentStatus = doctor.status || 'Attivo';
    const newStatus = currentStatus === 'Attivo' ? 'Inattivo' : 'Attivo';

    await updateDoctorStatus(doctor.id, newStatus);
    await refreshDoctors();

    if (selectedDoctor?.id === doctor.id) {
      await selectDoctor(doctor.id);
    }
  };

  const activeDoctor =
    doctors.find((doctor) => doctor.id === activeDoctorId) ||
    (selectedDoctor?.id === activeDoctorId ? selectedDoctor : null);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)', padding: '24px 20px 36px' }}>
      <style>{`
        * {
          box-sizing: border-box;
        }

        .page-card {
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: 20px;
          box-shadow: var(--shadow-card);
        }
      `}</style>

      <div style={{ maxWidth: 1400, margin: '0 auto' }}>
        <div className="page-card" style={{ padding: '28px 30px' }}>
          <div className={styles.container}>
            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h1 className={styles.title}>Gestione Medici</h1>
                  <p>Gestisci assegnazioni, specializzazioni e contatti dei medici.</p>
                </div>

                {canCreateDoctor && (
                  <button
                    className={styles.primaryButton}
                    type="button"
                    onClick={handleCreateClick}
                  >
                    Aggiungi medico
                  </button>
                )}
              </div>

              {error && <div className={styles.empty}>{error}</div>}

              <DoctorList
                doctors={doctors}
                loading={isLoading}
                onSelect={handleSelect}
                onEdit={handleEditClick}
                onDelete={handleDelete}
                onToggleStatus={handleToggleStatus}
              />
            </section>

            <section className={styles.panel}>
              {isEditing ? (
                <DoctorForm
                  doctor={activeDoctor}
                  onSubmit={handleFormSubmit}
                  onCancel={handleCancel}
                  specializations={specializations}
                  isLoading={isLoading}
                />
              ) : (
                <DoctorDetail
                  doctor={selectedDoctor}
                  onEdit={handleEditClick}
                  onDelete={handleDelete}
                />
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DoctorPage;
