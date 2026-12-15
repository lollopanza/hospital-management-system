import React, { useEffect, useState } from 'react';
import visitService, { Visit, ScheduleVisitPayload, VisitOutcomePayload } from '../services/visit.service';
import PatientService, { Patient } from '../services/patient.service';
import { doctorService, Doctor, isDoctorActive } from '../services/doctor.service';
import { useAuth } from '../hooks/useAuth';

const defaultDate = new Date().toISOString().slice(0, 10);

const getVisitDateTime = (visit: Visit): Date =>
  new Date(`${visit.visitDate}T${visit.visitTime}`);

const isFutureVisit = (visit: Visit): boolean =>
  getVisitDateTime(visit).getTime() > Date.now();

const VisitsPage: React.FC = () => {
  const { user } = useAuth();
  const isInactiveDoctor = Boolean(user?.isInactiveDoctor);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [filterDate, setFilterDate] = useState(defaultDate);
  const [filterDoctorId, setFilterDoctorId] = useState<number | undefined>(undefined);
  const [scheduleForm, setScheduleForm] = useState<ScheduleVisitPayload>({
    patientId: 0,
    doctorId: 0,
    visitDate: defaultDate,
    visitTime: '08:00',
    reason: ''
  });
  const [outcomeModalVisit, setOutcomeModalVisit] = useState<Visit | null>(null);
  const [outcomeForm, setOutcomeForm] = useState<VisitOutcomePayload>({
    diagnosis: '',
    treatment: '',
    notes: '',
    outcome: 'recovered'
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!isInactiveDoctor) loadLookupData();
  }, [isInactiveDoctor]);

  useEffect(() => {
    if (isInactiveDoctor && user?.doctorId) setFilterDoctorId(user.doctorId);
  }, [isInactiveDoctor, user?.doctorId]);

  useEffect(() => {
    loadVisits();
  }, [filterDate, filterDoctorId]);

  const loadLookupData = async () => {
    setError('');
    try {
      const [patientList, doctorList] = await Promise.all([
        PatientService.getAllPatients(),
        doctorService.getDoctors()
      ]);
      const eligiblePatients = patientList.filter((patient) => patient.status !== 'Deceduto');
      const activeDoctors = doctorList.filter(isDoctorActive);
      setPatients(eligiblePatients);
      setDoctors(doctorList);
      setScheduleForm((prev) => ({
        ...prev,
        patientId: eligiblePatients.some((patient) => patient.id === prev.patientId)
          ? prev.patientId
          : eligiblePatients[0]?.id || 0
      }));
      setScheduleForm((prev) => ({
        ...prev,
        doctorId: activeDoctors.some((doctor) => doctor.id === prev.doctorId)
          ? prev.doctorId
          : activeDoctors[0]?.id || 0
      }));
    } catch (err) {
      console.error(err);
      setError('Impossibile caricare pazienti o medici.');
    }
  };

  const loadVisits = async () => {
    setIsLoading(true);
    setError('');

    try {
      const visitsList = await visitService.listVisits({
        visitDate: filterDate,
        doctorId: filterDoctorId
      });
      setVisits(visitsList);
    } catch (err) {
      console.error(err);
      setError('Impossibile caricare le visite.');
      setVisits([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleScheduleVisit = async () => {
    if (!scheduleForm.patientId || !scheduleForm.doctorId || !scheduleForm.reason.trim()) {
      setError('Indica paziente, medico e motivo.');
      return;
    }

    const [hour, minute] = scheduleForm.visitTime.split(':').map(Number);
    const isValidTime =
      hour >= 8 &&
      (hour < 19 || (hour === 19 && minute === 30)) &&
      (minute === 0 || minute === 30);

    if (!isValidTime) {
      setError('Seleziona un orario valido tra 08:00 e 19:30 con step di 30 minuti.');
      return;
    }

    setIsSaving(true);
    setError('');
    setMessage('');

    try {
      await visitService.scheduleVisit(scheduleForm);
      setMessage('Visita pianificata con successo.');
      setScheduleForm((prev) => ({ ...prev, reason: '' }));
      await loadVisits();
    } catch (err) {
      console.error(err);
      setError((err as any)?.response?.data?.message || 'Impossibile pianificare la visita.');
    } finally {
      setIsSaving(false);
    }
  };

  const openOutcomeModal = (visit: Visit) => {
    if (isFutureVisit(visit)) {
      setError('Non puoi registrare l’esito prima della data e dell’orario della visita.');
      return;
    }
    setOutcomeModalVisit(visit);
    setOutcomeForm({ diagnosis: '', treatment: '', notes: '', outcome: 'recovered' });
    setError('');
    setMessage('');
  };

  const handleSubmitOutcome = async () => {
    if (!outcomeModalVisit) return;
    if (!outcomeForm.diagnosis.trim() || !outcomeForm.treatment.trim()) {
      setError('Diagnosi e trattamento sono obbligatori.');
      return;
    }

    setIsSaving(true);
    setError('');

    try {
      await visitService.recordOutcome(outcomeModalVisit.id, outcomeForm);
      setMessage('Esito visita registrato con successo.');
      setOutcomeModalVisit(null);
      await loadVisits();
    } catch (err) {
      console.error(err);
      setError(
        (err as any)?.response?.data?.message ||
        'Impossibile registrare l’esito della visita.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)', padding: '24px 20px 36px' }}>
      <style>{`
        * { box-sizing: border-box; }
        .page-card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 20px; box-shadow: var(--shadow-card); }
      `}</style>
      <div style={{ maxWidth: 1400, margin: '0 auto' }}>
        <div className="page-card" style={{ padding: '28px 30px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0 }}>Pianificazione Visite</h1>
          <p style={{ margin: '8px 0 0', color: '#4b5563' }}>
            {isInactiveDoctor
              ? 'Completa le visite che ti erano state assegnate prima della disattivazione.'
              : 'Pianifica visite, visualizza l’agenda dei medici e registra gli esiti.'}
          </p>
        </div>
      </div>

      {(error || message) && (
        <div style={{ marginBottom: 20, padding: 16, borderRadius: 10, background: error ? '#fee2e2' : '#d1fae5', color: error ? '#b91c1c' : '#065f46' }}>
          {error || message}
        </div>
      )}

      <section className="responsive-two-column" style={{ display: 'grid', gridTemplateColumns: isInactiveDoctor ? '1fr' : '1fr 1fr', gap: 16, marginBottom: 24 }}>
        {!isInactiveDoctor && <div style={{ background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 4px 15px rgba(15, 23, 42, 0.05)' }}>
          <h2 style={{ margin: '0 0 16px' }}>Pianifica una visita</h2>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Paziente
            <select
              value={scheduleForm.patientId}
              onChange={(e) => setScheduleForm((prev) => ({ ...prev, patientId: Number(e.target.value) }))}
              style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }}
            >
              {patients.length === 0 && <option value={0}>Nessun paziente disponibile</option>}
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>{patient.name} {patient.surname}</option>
              ))}
            </select>
          </label>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Doctor
            <select
              value={scheduleForm.doctorId}
              onChange={(e) => setScheduleForm((prev) => ({ ...prev, doctorId: Number(e.target.value) }))}
              style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }}
            >
              {doctors.filter(isDoctorActive).map((doctor) => (
                <option key={doctor.id} value={doctor.id}>{doctor.name}</option>
              ))}
            </select>
          </label>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Date
            <input
              type="date"
              value={scheduleForm.visitDate}
              onChange={(e) => setScheduleForm((prev) => ({ ...prev, visitDate: e.target.value }))}
              style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }}
            />
          </label>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Orario
            <input
              type="time"
              min="08:00"
              max="19:30"
              step={1800}
              value={scheduleForm.visitTime}
              onChange={(e) => setScheduleForm((prev) => ({ ...prev, visitTime: e.target.value }))}
              style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }}
            />
          </label>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Motivo
            <textarea
              value={scheduleForm.reason}
              onChange={(e) => setScheduleForm((prev) => ({ ...prev, reason: e.target.value }))}
              style={{ width: '100%', marginTop: 8, padding: 10, minHeight: 100, borderRadius: 10, border: '1px solid #d1d5db' }}
            />
          </label>
          <button
            type="button"
            disabled={isSaving || patients.length === 0}
            onClick={handleScheduleVisit}
            style={{ padding: '12px 20px', borderRadius: 10, border: 'none', background: 'var(--color-primary)', color: '#fff', cursor: 'pointer' }}
          >
            {isSaving ? 'Pianificazione...' : 'Pianifica visita'}
          </button>
        </div>}

        <div style={{ background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 4px 15px rgba(15, 23, 42, 0.05)' }}>
          <h2 style={{ margin: '0 0 16px' }}>Filtra visite</h2>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Date
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }}
            />
          </label>
          {!isInactiveDoctor && <label style={{ display: 'block', marginBottom: 12 }}>
            Doctor
            <select
              value={filterDoctorId ?? ''}
              onChange={(e) => setFilterDoctorId(e.target.value ? Number(e.target.value) : undefined)}
              style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }}
            >
              <option value="">Tutti i medici</option>
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>{doctor.name}</option>
              ))}
            </select>
          </label>}
          <p style={{ marginTop: 16, color: '#4b5563' }}>
            {isInactiveDoctor
              ? 'Sono mostrate esclusivamente le visite assegnate al tuo profilo prima della disattivazione.'
              : 'Le visite sono filtrate per data e, opzionalmente, per medico. Lascia vuoto per vedere l’intera agenda della giornata.'}
          </p>
        </div>
      </section>

      <div style={{ background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 4px 15px rgba(15, 23, 42, 0.05)' }}>
        <h2 style={{ margin: '0 0 16px' }}>Agenda visite</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '2px solid #e5e7eb' }}>
              <th style={{ padding: '12px 8px' }}>Data</th>
              <th style={{ padding: '12px 8px' }}>Orario</th>
              <th style={{ padding: '12px 8px' }}>Paziente</th>
              <th style={{ padding: '12px 8px' }}>Medico</th>
              <th style={{ padding: '12px 8px' }}>Stato</th>
              <th style={{ padding: '12px 8px' }}>Azioni</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} style={{ padding: 20, textAlign: 'center' }}>Caricamento visite...</td>
              </tr>
            ) : visits.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: 20, textAlign: 'center' }}>Nessuna visita trovata per questo filtro.</td>
              </tr>
            ) : (
              visits.map((visit) => (
                <tr key={visit.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <td style={{ padding: 12 }}>{visit.visitDate}</td>
                  <td style={{ padding: 12 }}>{visit.visitTime}</td>
                  <td style={{ padding: 12 }}>{visit.patientName}</td>
                  <td style={{ padding: 12 }}>{visit.doctorName}</td>
                  <td style={{ padding: 12, textTransform: 'capitalize' }}>
                    {visit.status.replace('_', ' ')}
                    {visit.status === 'scheduled' && isFutureVisit(visit) && (
                      <span style={{ display: 'inline-block', marginLeft: 8, padding: '4px 8px', borderRadius: 999, background: '#fef3c7', color: '#92400e', fontSize: 12, fontWeight: 700, textTransform: 'none' }}>
                        Visita futura
                      </span>
                    )}
                  </td>
                  <td style={{ padding: 12 }}>
                    {visit.status === 'scheduled' && !isFutureVisit(visit) ? (
                      <button
                        type="button"
                        onClick={() => openOutcomeModal(visit)}
                        style={{ padding: '8px 12px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer' }}
                      >
                        Registra esito
                      </button>
                    ) : visit.status === 'scheduled' ? (
                      <span style={{ color: '#92400e', fontSize: 13 }}>
                        Esito disponibile dopo la visita
                      </span>
                    ) : (
                      <span style={{ color: '#6b7280' }}>Nessuna azione</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {outcomeModalVisit && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <div style={{ width: '100%', maxWidth: 600, background: '#fff', borderRadius: 16, padding: 24, boxShadow: '0 12px 32px rgba(15, 23, 42, 0.2)' }}>
            <h2 style={{ margin: '0 0 16px' }}>Registra esito visita</h2>
            <p style={{ margin: '0 0 20px', color: '#4b5563' }}>Paziente: {outcomeModalVisit.patientName} — Medico: {outcomeModalVisit.doctorName}</p>
            <label style={{ display: 'block', marginBottom: 12 }}>
              Diagnosi
              <textarea
                value={outcomeForm.diagnosis}
                onChange={(e) => setOutcomeForm((prev) => ({ ...prev, diagnosis: e.target.value }))}
                style={{ width: '100%', marginTop: 8, padding: 10, minHeight: 90, borderRadius: 10, border: '1px solid #d1d5db' }}
              />
            </label>
            <label style={{ display: 'block', marginBottom: 12 }}>
              Trattamento
              <textarea
                value={outcomeForm.treatment}
                onChange={(e) => setOutcomeForm((prev) => ({ ...prev, treatment: e.target.value }))}
                style={{ width: '100%', marginTop: 8, padding: 10, minHeight: 90, borderRadius: 10, border: '1px solid #d1d5db' }}
              />
            </label>
            <label style={{ display: 'block', marginBottom: 12 }}>
              Note
              <textarea
                value={outcomeForm.notes}
                onChange={(e) => setOutcomeForm((prev) => ({ ...prev, notes: e.target.value }))}
                style={{ width: '100%', marginTop: 8, padding: 10, minHeight: 80, borderRadius: 10, border: '1px solid #d1d5db' }}
              />
            </label>
            <label style={{ display: 'block', marginBottom: 12 }}>
              Esito
              <select
                value={outcomeForm.outcome}
                onChange={(e) => setOutcomeForm((prev) => ({ ...prev, outcome: e.target.value }))}
                style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }}
              >
                <option value="recovered">Guarito</option>
                <option value="improved">Migliorato</option>
                <option value="unchanged">Invariato</option>
                <option value="deteriorated">Peggiorato</option>
                <option value="referred">Refertato</option>
              </select>
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
              <button
                type="button"
                onClick={() => setOutcomeModalVisit(null)}
                style={{ padding: '10px 16px', borderRadius: 10, border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer' }}
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSubmitOutcome}
                style={{ padding: '10px 16px', borderRadius: 10, border: 'none', background: 'var(--color-primary)', color: '#fff', cursor: 'pointer' }}
              >
                {isSaving ? 'Salvataggio...' : 'Salva esito'}
              </button>
            </div>
          </div>
        </div>
      )}
        </div>
      </div>
    </div>
  );
};

export default VisitsPage;
