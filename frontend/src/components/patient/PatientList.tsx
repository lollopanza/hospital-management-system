import React from 'react';
import { Patient } from '../../services/patient.service';
import styles from './PatientList.module.css';

interface PatientListProps {
  patients: Patient[];
  isLoading?: boolean;
  onEdit: (patient: Patient) => void;
  onDelete?: (id: number) => void;
  onView: (patient: Patient) => void;
}

export const PatientList: React.FC<PatientListProps> = ({
  patients,
  isLoading = false,
  onEdit,
  onDelete,
  onView
}) => {
  const patientList = Array.isArray(patients) ? patients : [];

  if (isLoading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>Caricamento pazienti...</p>
      </div>
    );
  }

  if (patientList.length === 0) {
    return (
      <div className={styles.emptyContainer}>
        <div className={styles.emptyIcon}>👥</div>
        <h3>Nessun paziente trovato</h3>
        <p>Crea un nuovo paziente per iniziare</p>
      </div>
    );
  }

  return (
    <div className={styles.tableContainer}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Nome</th>
            <th>Data di nascita</th>
            <th>Sesso</th>
            <th>Codice fiscale</th>
            <th>Telefono</th>
            <th>Azioni</th>
          </tr>
        </thead>
        <tbody>
          {patientList.map(patient => (
            <tr key={patient.id} className={styles.row}>
              <td className={styles.nameCell}>
                <div className={styles.patientName}>{patient.name} {patient.surname}</div>
                <div className={styles.patientId}>ID: {patient.id}</div>
              </td>
              <td>
                {patient.date_of_birth ? new Date(patient.date_of_birth).toLocaleDateString() : '—'}
              </td>
              <td>
                <span className={styles.badge}>
                  {patient.gender === 'M' ? '♂ Maschio' : patient.gender === 'F' ? '♀ Femmina' : patient.gender || '—'}
                </span>
              </td>
              <td className={styles.fiscalCode}>{patient.fiscal_code || '—'}</td>
              <td>{patient.phone || '—'}</td>
              <td className={styles.actionsCell}>
                <button
                  className={styles.viewButton}
                  onClick={() => onView(patient)}
                  title="Vedi dettagli"
                >
                  👁️
                </button>
                <button
                  className={styles.editButton}
                  onClick={() => onEdit(patient)}
                  title="Modifica paziente"
                >
                  ✏️
                </button>
                {onDelete && (
                  <button
                    className={styles.deleteButton}
                    onClick={() => {
                      if (window.confirm(`Delete patient "${patient.name} ${patient.surname}"?`)) {
                        onDelete(patient.id);
                      }
                    }}
                    title="Elimina paziente"
                  >
                    🗑️
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default PatientList;
