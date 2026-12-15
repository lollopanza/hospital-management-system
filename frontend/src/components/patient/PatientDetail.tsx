import React, { useEffect, useState } from 'react';
import PatientService, {
  Patient,
  PatientClinicalHistory,
  PatientExamHistoryEntry,
  PatientVisitHistoryEntry,
} from '../../services/patient.service';
import styles from './PatientDetail.module.css';

interface PatientDetailProps {
  patient: Patient;
  onEdit?: () => void;
  onClose: () => void;
  isLoading?: boolean;
}

export const PatientDetail: React.FC<PatientDetailProps> = ({
  patient,
  onEdit,
  onClose,
  isLoading = false
}) => {
  const [visits, setVisits] = useState<PatientVisitHistoryEntry[]>([]);
  const [exams, setExams] = useState<PatientExamHistoryEntry[]>([]);
  const [clinicalHistory, setClinicalHistory] = useState<PatientClinicalHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyWarning, setHistoryWarning] = useState('');

  const calculateAge = (dateOfBirth?: string): number | null => {
    if (!dateOfBirth) return null;
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const age = calculateAge(patient.dateOfBirth ?? patient.date_of_birth);

  useEffect(() => {
    let isMounted = true;

    const loadHistory = async () => {
      if (!patient?.id) return;

      setHistoryLoading(true);
      setHistoryWarning('');
      try {
        const [clinicalResult, visitResult, examResult] = await Promise.allSettled([
          PatientService.getPatientClinicalHistory(patient.id),
          PatientService.getPatientVisitHistory(patient.id),
          PatientService.getPatientExamHistory(patient.id),
        ]);

        if (isMounted) {
          setClinicalHistory(clinicalResult.status === 'fulfilled' ? clinicalResult.value : null);
          setVisits(visitResult.status === 'fulfilled' ? visitResult.value : []);
          setExams(examResult.status === 'fulfilled' ? examResult.value : []);

          const failedSections = [
            clinicalResult.status === 'rejected' ? 'anamnesi' : null,
            visitResult.status === 'rejected' ? 'visite' : null,
            examResult.status === 'rejected' ? 'esami' : null,
          ].filter((section): section is string => section !== null);
          setHistoryWarning(
            failedSections.length > 0
              ? `Alcune sezioni non sono disponibili: ${failedSections.join(', ')}.`
              : ''
          );
        }
      } catch (error) {
        console.error('Failed to load patient history:', error);
        if (isMounted) {
          setVisits([]);
          setExams([]);
        }
      } finally {
        if (isMounted) {
          setHistoryLoading(false);
        }
      }
    };

    loadHistory();

    return () => {
      isMounted = false;
    };
  }, [patient.id]);

  const displayedPatient = clinicalHistory?.patient ?? patient;
  const anamnesis = clinicalHistory?.anamnesis;
  const procedures = clinicalHistory?.procedures ?? [];
  const dateOfBirth = displayedPatient.dateOfBirth ?? displayedPatient.date_of_birth;
  const medicalHistory = anamnesis?.familyHistory;
  const allergies = anamnesis?.allergies;
  const bloodType = displayedPatient.bloodType ?? displayedPatient.blood_type;
  const fiscalCode = displayedPatient.fiscalCode ?? displayedPatient.fiscal_code;
  const createdAt = displayedPatient.createdAt ?? displayedPatient.created_at;
  const updatedAt = displayedPatient.updatedAt ?? displayedPatient.updated_at;

  const detailItem = (label: string, value?: string | null) => (
    <div className={styles.detailItem}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>{value || '—'}</span>
    </div>
  );

  return (
    <div className={styles.modal}>
      <div className={styles.modalContent}>
        <div className={styles.header}>
          <h2 className={styles.title}>{displayedPatient.name} {displayedPatient.surname}</h2>
          <button className={styles.closeButton} onClick={onClose}>✕</button>
        </div>

        <div className={styles.body}>
          {/* Personal Information */}
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Informazioni personali</h3>
            <div className={styles.grid}>
              {detailItem('ID paziente', displayedPatient.id.toString())}
              {detailItem('Nome completo', `${displayedPatient.name} ${displayedPatient.surname}`)}
              {detailItem('Data di nascita', dateOfBirth ? new Date(dateOfBirth).toLocaleDateString() : null)}
              {age !== null && detailItem('Età', `${age} anni`)}
              {detailItem('Sesso', displayedPatient.gender ? (displayedPatient.gender === 'M' ? 'Maschio' : displayedPatient.gender === 'F' ? 'Femmina' : 'Altro') : null)}
              {detailItem('Codice fiscale', fiscalCode)}
              {detailItem('Nazionalità', displayedPatient.nationality)}
            </div>
          </section>

          {/* Contact Information */}
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Contatti</h3>
            <div className={styles.grid}>
              {detailItem('Email', displayedPatient.email)}
              {detailItem('Telefono', displayedPatient.phone)}
            </div>
          </section>

          {/* Metadata */}
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Informazioni</h3>
            <div className={styles.grid}>
              {detailItem('Creato il', createdAt ? new Date(createdAt).toLocaleString() : null)}
              {detailItem('Ultimo aggiornamento', updatedAt ? new Date(updatedAt).toLocaleString() : null)}
            </div>
          </section>

          {/* Clinical History */}
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Storico clinico</h3>
            <div className={styles.grid} style={{ marginBottom: 16 }}>
              {detailItem('Gruppo sanguigno', bloodType)}
              {detailItem('Allergie', allergies)}
            </div>
            {medicalHistory && (
              <div style={{ marginBottom: 16 }}>
                <div className={styles.label}>Storia clinica generale</div>
                <p className={styles.textValue}>{medicalHistory}</p>
              </div>
            )}
            {historyWarning && (
              <div style={{ marginBottom: 12, color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: 10, fontSize: 13 }}>
                {historyWarning}
              </div>
            )}
            {historyLoading ? (
              <div style={{ color: '#6b7280', fontSize: 14 }}>Caricamento storico…</div>
            ) : (
              <>
                <div style={{ marginBottom: 12, color: '#6b7280', fontSize: 13 }}>
                  Visite: {visits.length} • Esami: {exams.length} • Interventi: {procedures.length}
                </div>

                {procedures.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ margin: '0 0 8px', fontSize: 15, color: '#111827' }}>Interventi</h4>
                    <div style={{ display: 'grid', gap: 8 }}>
                      {procedures.map((procedure) => (
                        <div key={`${procedure.patientId}-${procedure.createdAt}`} style={{ padding: 10, border: '1px solid #e5e7eb', borderRadius: 10, background: '#f9fafb' }}>
                          <div style={{ fontWeight: 600, color: '#111827' }}>
                            {procedure.procedureName}
                          </div>
                          <div style={{ color: '#374151', fontSize: 13, marginTop: 2 }}>
                            {procedure.performedAt
                              ? new Date(procedure.performedAt).toLocaleString()
                              : 'Data non indicata'}
                          </div>
                          <div style={{ color: '#6b7280', fontSize: 12, marginTop: 4 }}>
                            Medico: {procedure.doctorName || '—'}
                            {procedure.outcome ? ` • Esito: ${procedure.outcome}` : ''}
                          </div>
                          {procedure.notes && (
                            <div style={{ color: '#6b7280', fontSize: 12, marginTop: 4 }}>
                              Note: {procedure.notes}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {visits.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ margin: '0 0 8px', fontSize: 15, color: '#111827' }}>Visite</h4>
                    <div style={{ display: 'grid', gap: 8 }}>
                      {visits.map((visit) => (
                        <div key={visit.id} style={{ padding: 10, border: '1px solid #e5e7eb', borderRadius: 10, background: '#f9fafb' }}>
                          <div style={{ fontWeight: 600, color: '#111827' }}>
                            {visit.visitDate ? new Date(visit.visitDate).toLocaleDateString() : 'Data non disponibile'}
                            {visit.visitTime ? ` · ${visit.visitTime}` : ''}
                          </div>
                          <div style={{ color: '#374151', fontSize: 13, marginTop: 2 }}>
                            {visit.reason || 'Nessuna motivazione indicata'}
                          </div>
                          <div style={{ color: '#6b7280', fontSize: 12, marginTop: 4 }}>
                            Medico: {visit.doctorName || '—'}{visit.doctorSpecialization ? ` · ${visit.doctorSpecialization}` : ''}
                            {visit.status ? ` · Stato: ${visit.status}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {exams.length > 0 && (
                  <div>
                    <h4 style={{ margin: '0 0 8px', fontSize: 15, color: '#111827' }}>Esami</h4>
                    <div style={{ display: 'grid', gap: 8 }}>
                      {exams.map((exam) => (
                        <div key={exam.requestId} style={{ padding: 10, border: '1px solid #e5e7eb', borderRadius: 10, background: '#f9fafb' }}>
                          <div style={{ fontWeight: 600, color: '#111827' }}>
                            {exam.examTypeName || 'Esame'}
                          </div>
                          <div style={{ color: '#374151', fontSize: 13, marginTop: 2 }}>
                            Richiesto il {exam.requestDate ? new Date(exam.requestDate).toLocaleDateString() : 'data non disponibile'}
                          </div>
                          <div style={{ color: '#6b7280', fontSize: 12, marginTop: 4 }}>
                            Medico: {exam.doctorName || '—'}
                            {exam.status ? ` · Stato: ${exam.status}` : ''}
                            {exam.result?.interpretation ? ` · Esito: ${exam.result.interpretation}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {visits.length === 0 && exams.length === 0 && procedures.length === 0 && (
                  <div style={{ color: '#9ca3af', fontSize: 14 }}>Nessun elemento di storico disponibile per questo paziente.</div>
                )}
              </>
            )}
          </section>
        </div>

        <div className={styles.footer}>
          {onEdit && (
            <button className={styles.editButton} onClick={onEdit} disabled={isLoading}>
              ✏️ Modifica paziente
            </button>
          )}
          <button className={styles.closeButtonFooter} onClick={onClose} disabled={isLoading}>
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
};

export default PatientDetail;
