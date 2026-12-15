import React from 'react';
import { Doctor } from '../../services/doctor.service';
import styles from './doctor.module.css';

interface DoctorDetailProps {
  doctor: Doctor | null;
  onEdit: (doctor: Doctor) => void;
  onDelete: (doctor: Doctor) => void;
}

export const DoctorDetail: React.FC<DoctorDetailProps> = ({ doctor, onEdit, onDelete }) => {
  if (!doctor) {
    return <div className={styles.empty}>Seleziona un medico per visualizzare i dettagli.</div>;
  }

  const doctorName = `${doctor.firstName || doctor.name || ''} ${doctor.lastName || doctor.surname || ''}`.trim();
  const specializationName = doctor.specialization?.name || (typeof doctor.specialization === 'string' ? doctor.specialization : 'Nessuna specializzazione assegnata');

  const licenseNumber = doctor.licenseNumber || (doctor as any).license_number || 'N/D';

  return (
    <div className={styles.detailCard}>
      <div className={styles.detailHeader}>
        <div>
          <h2>{doctorName || 'Medico sconosciuto'}</h2>
          <p>{specializationName}</p>
        </div>
        <div className={styles.detailActions}>
          <button type="button" className={styles.editButton} onClick={() => onEdit(doctor)}>
            Modifica
          </button>
          <button type="button" className={styles.deleteButton} onClick={() => onDelete(doctor)}>
            Elimina
          </button>
        </div>
      </div>

      <div className={styles.detailBody}>
        <p>
          <strong>Licenza:</strong> {licenseNumber}
        </p>
        <p>
          <strong>Email:</strong> {doctor.email || 'N/D'}
        </p>
        <p>
          <strong>Telefono:</strong> {doctor.phone || 'N/D'}
        </p>
        <p>
          <strong>Stato:</strong> {doctor.status || 'Attivo'}
        </p>
        <div>
          <strong>Reparti:</strong>
          {doctor.wards?.length ? (
            <ul className={styles.wardList}>
              {doctor.wards.map((ward) => (
                <li key={ward.id}>{ward.name}</li>
              ))}
            </ul>
          ) : (
            <span className={styles.emptyText}> Nessun reparto assegnato.</span>
          )}
        </div>
      </div>
    </div>
  );
};

export default DoctorDetail;
