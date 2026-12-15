import React from 'react';
import { Doctor } from '../../services/doctor.service';
import Loading from '../common/Loading';
import styles from './doctor.module.css';

interface DoctorListProps {
  doctors: Doctor[];
  loading: boolean;
  onSelect: (doctor: Doctor) => void;
  onEdit: (doctor: Doctor) => void;
  onDelete: (doctor: Doctor) => void;
  onToggleStatus?: (doctor: Doctor) => void;
}

function getDoctorName(doctor: Doctor): string {
  const fullName = [
    doctor.firstName || doctor.name,
    doctor.lastName || doctor.surname
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  return fullName || 'Medico senza nome';
}

function getSpecializationName(doctor: Doctor): string {
  if (doctor.specialization && typeof doctor.specialization === 'object') {
    return doctor.specialization.name || 'Non assegnata';
  }

  if (typeof doctor.specialization === 'string') {
    return doctor.specialization;
  }

  return doctor.specializationName || 'Non assegnata';
}

function getWardNames(doctor: Doctor): string {
  const wards = doctor.wards || [];

  if (!Array.isArray(wards) || wards.length === 0) {
    return 'Nessuno';
  }

  return wards
    .map((ward) => ward.name)
    .filter(Boolean)
    .join(', ') || 'Nessuno';
}

function normalizeStatus(status?: string): 'Attivo' | 'Inattivo' {
  const normalized = String(status || 'Attivo').toLowerCase();

  if (normalized === 'inactive' || normalized === 'inattivo') {
    return 'Inattivo';
  }

  return 'Attivo';
}

export const DoctorList: React.FC<DoctorListProps> = ({
  doctors,
  loading,
  onSelect,
  onEdit,
  onDelete,
  onToggleStatus
}) => {
  if (loading) {
    return <Loading message="Caricamento medici..." />;
  }

  if (doctors.length === 0) {
    return <div className={styles.empty}>Nessun medico trovato.</div>;
  }

  return (
    <div className={styles.tableWrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Nome</th>
            <th>Licenza</th>
            <th>Specializzazione</th>
            <th>Reparti</th>
            <th>Stato</th>
            <th>Azioni</th>
          </tr>
        </thead>

        <tbody>
          {doctors.map((doctor) => {
            const status = normalizeStatus(doctor.status);
            const isActive = status === 'Attivo';

            return (
              <tr key={doctor.id}>
                <td>
                  <button
                    type="button"
                    className={styles.linkButton}
                    onClick={() => onSelect(doctor)}
                  >
                    {getDoctorName(doctor)}
                  </button>
                </td>

                <td>{doctor.licenseNumber || (doctor as any).license_number || 'N/D'}</td>

                <td>{getSpecializationName(doctor)}</td>

                <td>{getWardNames(doctor)}</td>

                <td>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: '76px',
                      padding: '5px 10px',
                      borderRadius: '999px',
                      fontSize: '13px',
                      fontWeight: 700,
                      background: isActive ? '#dcfce7' : '#fee2e2',
                      color: isActive ? '#166534' : '#991b1b'
                    }}
                  >
                    {status}
                  </span>
                </td>

                <td className={styles.actions}>
                  <div className={styles.actionButtons}>
                    {onToggleStatus && (
                      <button
                        className={isActive ? styles.deleteButton : styles.editButton}
                        type="button"
                        onClick={() => onToggleStatus(doctor)}
                      >
                        {isActive ? 'Disattiva' : 'Attiva'}
                      </button>
                    )}

                    <button
                      className={styles.editButton}
                      type="button"
                      onClick={() => onEdit(doctor)}
                    >
                      Modifica
                    </button>

                    <button
                      className={styles.deleteButton}
                      type="button"
                      onClick={() => onDelete(doctor)}
                    >
                      Elimina
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default DoctorList;
