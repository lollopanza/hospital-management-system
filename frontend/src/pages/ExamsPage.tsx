import React, { useEffect, useState } from 'react';
import examService, { CreateExamTypePayload, ExamRequest, ExamType, PrescribeExamPayload, RecordExamResultPayload } from '../services/exam.service';
import PatientService, { Patient } from '../services/patient.service';
import { doctorService, Doctor, isDoctorActive } from '../services/doctor.service';
import { useAuth } from '../hooks/useAuth';

const EMPTY_EXAM_TYPE_FORM = {
  name: '',
  description: '',
  cost: '',
  executionTimeMinutes: '30',
  referenceValuesMin: '',
  referenceValuesMax: '',
  unit: '',
  normalRange: ''
};

const numericReference = (value?: string): number | undefined => {
  if (!value?.trim()) return undefined;
  const parsed = Number(value.trim());
  return Number.isFinite(parsed) ? parsed : undefined;
};

const ExamsPage: React.FC = () => {
  const { user } = useAuth();
  const isInactiveDoctor = Boolean(user?.isInactiveDoctor);
  const canManageExamTypes = !isInactiveDoctor && ['admin', 'director', 'head_doctor'].includes(String(user?.role));
  const canHandleExamRequests = ['admin', 'head_doctor', 'doctor'].includes(String(user?.role));
  const canPrescribeExams = canHandleExamRequests && !isInactiveDoctor;
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [examTypes, setExamTypes] = useState<ExamType[]>([]);
  const [pendingRequests, setPendingRequests] = useState<ExamRequest[]>([]);
  const [formState, setFormState] = useState<PrescribeExamPayload>({
    patientId: 0,
    examTypeId: 0,
    requestedBy: 0,
    notes: ''
  });
  const [selectedRequest, setSelectedRequest] = useState<ExamRequest | null>(null);
  const [resultState, setResultState] = useState<RecordExamResultPayload>({
    value: '',
    interpretation: 'normal',
    notes: ''
  });
  const [itemState, setItemState] = useState({
    analyteCode: '',
    analyteName: '',
    numericValue: '',
    unit: '',
    referenceMin: '',
    referenceMax: '',
    referenceText: '',
    notes: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [showExamTypeForm, setShowExamTypeForm] = useState(false);
  const [examTypeForm, setExamTypeForm] = useState(EMPTY_EXAM_TYPE_FORM);
  const hasCatalogReferenceMin = Boolean(selectedRequest?.referenceValuesMin?.trim());
  const hasCatalogReferenceMax = Boolean(selectedRequest?.referenceValuesMax?.trim());

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    setError('');

    try {
      if (isInactiveDoctor) {
        const requests = await examService.getPendingExamRequests();
        setPendingRequests(requests);
        return;
      }

      const [patientList, doctorList, examTypeList, requests] = await Promise.all([
        PatientService.getAllPatients(),
        doctorService.getDoctors(),
        examService.getExamTypes(),
        examService.getPendingExamRequests()
      ]);

      const eligiblePatients = patientList.filter((patient) => patient.status !== 'Deceduto');
      const activeDoctors = doctorList.filter(isDoctorActive);
      setPatients(eligiblePatients);
      setDoctors(activeDoctors);
      setExamTypes(examTypeList);
      setPendingRequests(requests);

      setFormState((prev) => ({
        patientId: eligiblePatients.some((patient) => patient.id === prev.patientId)
          ? prev.patientId
          : eligiblePatients[0]?.id || 0,
        examTypeId: prev.examTypeId || examTypeList[0]?.id || 0,
        requestedBy: activeDoctors.some((doctor) => doctor.id === prev.requestedBy)
          ? prev.requestedBy
          : activeDoctors[0]?.id || 0,
        notes: prev.notes || ''
      }));
    } catch (err) {
      console.error(err);
      setError('Impossibile caricare i dati degli esami.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePrescribeExam = async () => {
    if (!formState.patientId || !formState.examTypeId || !formState.requestedBy) {
      setError('Seleziona paziente, tipo di esame e medico richiedente.');
      return;
    }

    setIsSaving(true);
    setError('');
    setMessage('');

    try {
      await examService.prescribeExam(formState);
      setMessage('Esame prescritto con successo.');
      setFormState((prev) => ({ ...prev, notes: '' }));
      await loadData();
    } catch (err) {
      console.error(err);
      setError((err as any)?.response?.data?.message || 'Impossibile prescrivere l’esame.');
    } finally {
      setIsSaving(false);
    }
  };

  const openResultModal = (request: ExamRequest) => {
    setSelectedRequest(request);
    setResultState({ value: '', interpretation: 'normal', notes: '' });
    setItemState({
      analyteCode: '',
      analyteName: request.examTypeName || 'Risultato',
      numericValue: '',
      unit: request.unit || '',
      referenceMin: request.referenceValuesMin?.trim() || '',
      referenceMax: request.referenceValuesMax?.trim() || '',
      referenceText: '',
      notes: ''
    });
    setError('');
    setMessage('');
  };

  const handleRecordResult = async () => {
    if (!selectedRequest || !itemState.analyteName.trim() || (!resultState.value.trim() && itemState.numericValue === '')) {
      setError('Nome analita e almeno un valore sono obbligatori.');
      return;
    }

    setIsSaving(true);
    setError('');

    const referenceMin = itemState.referenceMin.trim() || undefined;
    const referenceMax = itemState.referenceMax.trim() || undefined;
    const numericMin = numericReference(referenceMin);
    const numericMax = numericReference(referenceMax);
    if (numericMin !== undefined && numericMax !== undefined && numericMin > numericMax) {
      setIsSaving(false);
      setError('Il valore minimo di riferimento non può superare quello massimo.');
      return;
    }

    try {
      await examService.recordExamResult(selectedRequest.id, {
        ...resultState,
        value: resultState.value || itemState.numericValue,
        items: [{
          analyteCode: itemState.analyteCode.trim() || undefined,
          analyteName: itemState.analyteName.trim(),
          numericValue: itemState.numericValue === '' ? undefined : Number(itemState.numericValue),
          textValue: resultState.value.trim() || undefined,
          unit: itemState.unit.trim() || undefined,
          referenceMin,
          referenceMax,
          referenceText: itemState.referenceText.trim() || undefined,
          interpretation: resultState.interpretation,
          notes: itemState.notes.trim() || undefined
        }]
      });
      setMessage('Risultato dell’esame registrato con successo.');
      setSelectedRequest(null);
      await loadData();
    } catch (err) {
      console.error(err);
      setError((err as any)?.response?.data?.message || 'Impossibile registrare il risultato dell’esame.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateExamType = async () => {
    if (!examTypeForm.name.trim() || examTypeForm.cost === '' || !examTypeForm.executionTimeMinutes) {
      setError('Nome, costo e tempo di esecuzione sono obbligatori.');
      return;
    }

    const min = examTypeForm.referenceValuesMin.trim() || undefined;
    const max = examTypeForm.referenceValuesMax.trim() || undefined;
    const numericMin = numericReference(min);
    const numericMax = numericReference(max);
    if (numericMin !== undefined && numericMax !== undefined && numericMin > numericMax) {
      setError('Il valore minimo di riferimento non può superare quello massimo.');
      return;
    }

    const payload: CreateExamTypePayload = {
      name: examTypeForm.name.trim(),
      description: examTypeForm.description.trim() || undefined,
      cost: Number(examTypeForm.cost),
      executionTimeMinutes: Number(examTypeForm.executionTimeMinutes),
      referenceValuesMin: min,
      referenceValuesMax: max,
      unit: examTypeForm.unit.trim() || undefined,
      normalRange: examTypeForm.normalRange.trim() || undefined
    };

    try {
      setIsSaving(true);
      setError('');
      await examService.createExamType(payload);
      setExamTypeForm(EMPTY_EXAM_TYPE_FORM);
      setShowExamTypeForm(false);
      setMessage('Tipo di esame creato correttamente.');
      await loadData();
    } catch (err: any) {
      const data = err.response?.data;
      setError(data?.details?.[0] || data?.message || 'Impossibile creare il tipo di esame.');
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
          <h1 style={{ margin: 0 }}>Gestione Esami</h1>
          <p style={{ margin: '8px 0 0', color: '#4b5563' }}>
            {isInactiveDoctor
              ? 'Completa gli esami che ti erano stati assegnati prima della disattivazione.'
              : 'Prescrivi esami, monitora richieste in sospeso e registra risultati.'}
          </p>
        </div>
        {canManageExamTypes && (
          <button
            type="button"
            onClick={() => { setShowExamTypeForm(true); setError(''); setMessage(''); }}
            style={{ padding: '11px 18px', borderRadius: 10, border: 'none', background: 'var(--color-primary)', color: '#fff', cursor: 'pointer', fontWeight: 700 }}
          >
            Nuovo tipo di esame
          </button>
        )}
      </div>

      {(error || message) && (
        <div style={{ marginBottom: 20, padding: 16, borderRadius: 10, background: error ? '#fee2e2' : '#d1fae5', color: error ? '#b91c1c' : '#065f46' }}>
          {error || message}
        </div>
      )}

      {canPrescribeExams && (
      <section className="responsive-two-column" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16, marginBottom: 24 }}>
        {canPrescribeExams && (
        <div style={{ background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 4px 15px rgba(15, 23, 42, 0.05)' }}>
          <h2 style={{ margin: '0 0 16px' }}>Prescrivi esame</h2>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Paziente
            <select
              value={formState.patientId}
              onChange={(e) => setFormState((prev) => ({ ...prev, patientId: Number(e.target.value) }))}
              style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }}
            >
              {patients.length === 0 && <option value={0}>Nessun paziente disponibile</option>}
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>{patient.name} {patient.surname}</option>
              ))}
            </select>
          </label>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Tipo di esame
            <select
              value={formState.examTypeId}
              onChange={(e) => setFormState((prev) => ({ ...prev, examTypeId: Number(e.target.value) }))}
              style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }}
            >
              {examTypes.map((examType) => (
                <option key={examType.id} value={examType.id}>{examType.name}</option>
              ))}
            </select>
          </label>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Medico richiedente
            <select
              value={formState.requestedBy}
              onChange={(e) => setFormState((prev) => ({ ...prev, requestedBy: Number(e.target.value) }))}
              style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }}
            >
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>{doctor.name}</option>
              ))}
            </select>
          </label>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Notes
            <textarea
              value={formState.notes}
              onChange={(e) => setFormState((prev) => ({ ...prev, notes: e.target.value }))}
              style={{ width: '100%', marginTop: 8, padding: 10, minHeight: 90, borderRadius: 10, border: '1px solid #d1d5db' }}
            />
          </label>
          <button
            type="button"
            disabled={isSaving || patients.length === 0}
            onClick={handlePrescribeExam}
            style={{ padding: '12px 20px', borderRadius: 10, border: 'none', background: 'var(--color-primary)', color: '#fff', cursor: 'pointer' }}
          >
            {isSaving ? 'Invio in corso...' : 'Prescrivi esame'}
          </button>
        </div>
        )}

      </section>
      )}

      <div style={{ background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 4px 15px rgba(15, 23, 42, 0.05)' }}>
        <h2 style={{ margin: '0 0 16px' }}>Richieste esami in sospeso</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '2px solid #e5e7eb' }}>
              <th style={{ padding: '12px 8px' }}>Paziente</th>
              <th style={{ padding: '12px 8px' }}>Esame</th>
              <th style={{ padding: '12px 8px' }}>Richiesto da</th>
              <th style={{ padding: '12px 8px' }}>Stato</th>
              <th style={{ padding: '12px 8px' }}>Data richiesta</th>
              <th style={{ padding: '12px 8px' }}>Azioni</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} style={{ padding: 20, textAlign: 'center' }}>Caricamento richieste esami...</td>
              </tr>
            ) : pendingRequests.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: 20, textAlign: 'center' }}>Nessuna richiesta di esame in sospeso.</td>
              </tr>
            ) : (
              pendingRequests.map((request) => (
                <tr key={request.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <td style={{ padding: 12 }}>{request.patientName}</td>
                  <td style={{ padding: 12 }}>{request.examTypeName}</td>
                  <td style={{ padding: 12 }}>{request.doctorName}</td>
                  <td style={{ padding: 12, textTransform: 'capitalize' }}>{request.status?.replace('_', ' ') || 'unknown'}</td>
                  <td style={{ padding: 12 }}>{request.requestDate ? new Date(request.requestDate).toLocaleDateString() : '-'}</td>
                  <td style={{ padding: 12 }}>
                    {canHandleExamRequests ? (
                      <button
                        type="button"
                        onClick={() => openResultModal(request)}
                        style={{ padding: '8px 12px', background: 'var(--color-primary)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer' }}
                      >
                        Registra risultato
                      </button>
                    ) : '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedRequest && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <div style={{ width: '100%', maxWidth: 700, maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: 16, padding: 24, boxShadow: '0 12px 32px rgba(15, 23, 42, 0.2)' }}>
            <h2 style={{ margin: '0 0 16px' }}>Registra risultato esame</h2>
            <p style={{ margin: '0 0 16px', color: '#4b5563' }}>{selectedRequest.patientName} — {selectedRequest.examTypeName}</p>
            {(hasCatalogReferenceMin || hasCatalogReferenceMax) && (
              <div style={{ margin: '0 0 16px', padding: 12, borderRadius: 10, background: '#eff6ff', color: '#1d4ed8' }}>
                I valori di riferimento presenti nel tipo di esame vengono applicati automaticamente e non sono modificabili nel referto.
              </div>
            )}
            <label style={{ display: 'block', marginBottom: 12 }}>
              Valore testuale
              <input
                type="text"
                value={resultState.value}
                onChange={(e) => setResultState((prev) => ({ ...prev, value: e.target.value }))}
                style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }}
              />
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
              <label style={{ display: 'block', marginBottom: 12 }}>
                Codice analita
                <input value={itemState.analyteCode} onChange={(e) => setItemState((prev) => ({ ...prev, analyteCode: e.target.value }))} style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'block', marginBottom: 12 }}>
                Nome analita
                <input value={itemState.analyteName} onChange={(e) => setItemState((prev) => ({ ...prev, analyteName: e.target.value }))} style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }} />
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <label style={{ display: 'block', marginBottom: 12 }}>
                Valore numerico
                <input type="number" step="any" value={itemState.numericValue} onChange={(e) => setItemState((prev) => ({ ...prev, numericValue: e.target.value }))} style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'block', marginBottom: 12 }}>
                Unità di misura
                <input value={itemState.unit} onChange={(e) => setItemState((prev) => ({ ...prev, unit: e.target.value }))} style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }} />
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <label style={{ display: 'block', marginBottom: 12 }}>
                Riferimento minimo
                <input
                  type="text"
                  maxLength={100}
                  value={itemState.referenceMin}
                  disabled={hasCatalogReferenceMin}
                  onChange={(e) => setItemState((prev) => ({ ...prev, referenceMin: e.target.value }))}
                  style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db', background: hasCatalogReferenceMin ? '#f3f4f6' : '#fff' }}
                />
              </label>
              <label style={{ display: 'block', marginBottom: 12 }}>
                Riferimento massimo
                <input
                  type="text"
                  maxLength={100}
                  value={itemState.referenceMax}
                  disabled={hasCatalogReferenceMax}
                  onChange={(e) => setItemState((prev) => ({ ...prev, referenceMax: e.target.value }))}
                  style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db', background: hasCatalogReferenceMax ? '#f3f4f6' : '#fff' }}
                />
              </label>
            </div>
            <label style={{ display: 'block', marginBottom: 12 }}>
              Riferimento testuale
              <input value={itemState.referenceText} onChange={(e) => setItemState((prev) => ({ ...prev, referenceText: e.target.value }))} placeholder="Es. negativo" style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }} />
            </label>
            <label style={{ display: 'block', marginBottom: 12 }}>
              Interpretazione
              <select
                value={resultState.interpretation}
                onChange={(e) => setResultState((prev) => ({ ...prev, interpretation: e.target.value }))}
                style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 10, border: '1px solid #d1d5db' }}
              >
                <option value="normal">Normale</option>
                <option value="abnormal_high">Alto anomalo</option>
                <option value="abnormal_low">Basso anomalo</option>
                <option value="critical">Critico</option>
              </select>
            </label>
            <label style={{ display: 'block', marginBottom: 12 }}>
              Note del referto
              <textarea
                value={resultState.notes}
                onChange={(e) => setResultState((prev) => ({ ...prev, notes: e.target.value }))}
                style={{ width: '100%', marginTop: 8, padding: 10, minHeight: 100, borderRadius: 10, border: '1px solid #d1d5db' }}
              />
            </label>
            <label style={{ display: 'block', marginBottom: 12 }}>
              Note dell’analita
              <textarea
                value={itemState.notes}
                onChange={(e) => setItemState((prev) => ({ ...prev, notes: e.target.value }))}
                style={{ width: '100%', marginTop: 8, padding: 10, minHeight: 70, borderRadius: 10, border: '1px solid #d1d5db' }}
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                style={{ padding: '10px 16px', borderRadius: 10, border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer' }}
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleRecordResult}
                style={{ padding: '10px 16px', borderRadius: 10, border: 'none', background: 'var(--color-primary)', color: '#fff', cursor: 'pointer' }}
              >
                {isSaving ? 'Salvataggio...' : 'Salva risultato'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showExamTypeForm && canManageExamTypes && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 20, background: 'rgba(15, 23, 42, 0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 20, overflowY: 'auto' }}>
          <div style={{ width: '100%', maxWidth: 720, background: '#fff', borderRadius: 16, padding: 24, boxShadow: '0 12px 32px rgba(15, 23, 42, 0.2)' }}>
            <h2 style={{ margin: '0 0 18px' }}>Nuovo tipo di esame</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <label style={{ gridColumn: '1 / -1' }}>
                Nome *
                <input value={examTypeForm.name} onChange={(e) => setExamTypeForm(prev => ({ ...prev, name: e.target.value }))} style={{ width: '100%', marginTop: 6, padding: 10, border: '1px solid #d1d5db', borderRadius: 8 }} />
              </label>
              <label style={{ gridColumn: '1 / -1' }}>
                Descrizione
                <textarea value={examTypeForm.description} onChange={(e) => setExamTypeForm(prev => ({ ...prev, description: e.target.value }))} rows={3} style={{ width: '100%', marginTop: 6, padding: 10, border: '1px solid #d1d5db', borderRadius: 8, resize: 'vertical' }} />
              </label>
              <label>
                Costo (€) *
                <input type="number" min="0" step="0.01" value={examTypeForm.cost} onChange={(e) => setExamTypeForm(prev => ({ ...prev, cost: e.target.value }))} style={{ width: '100%', marginTop: 6, padding: 10, border: '1px solid #d1d5db', borderRadius: 8 }} />
              </label>
              <label>
                Tempo di esecuzione (minuti) *
                <input type="number" min="1" step="1" value={examTypeForm.executionTimeMinutes} onChange={(e) => setExamTypeForm(prev => ({ ...prev, executionTimeMinutes: e.target.value }))} style={{ width: '100%', marginTop: 6, padding: 10, border: '1px solid #d1d5db', borderRadius: 8 }} />
              </label>
              <label>
                Valore minimo di riferimento
                <input type="text" maxLength={100} value={examTypeForm.referenceValuesMin} onChange={(e) => setExamTypeForm(prev => ({ ...prev, referenceValuesMin: e.target.value }))} placeholder="es. 4, < 5 o negativo" style={{ width: '100%', marginTop: 6, padding: 10, border: '1px solid #d1d5db', borderRadius: 8 }} />
              </label>
              <label>
                Valore massimo di riferimento
                <input type="text" maxLength={100} value={examTypeForm.referenceValuesMax} onChange={(e) => setExamTypeForm(prev => ({ ...prev, referenceValuesMax: e.target.value }))} placeholder="es. 10, > 20 o positivo" style={{ width: '100%', marginTop: 6, padding: 10, border: '1px solid #d1d5db', borderRadius: 8 }} />
              </label>
              <label>
                Unità di misura
                <input value={examTypeForm.unit} onChange={(e) => setExamTypeForm(prev => ({ ...prev, unit: e.target.value }))} placeholder="es. mg/dL" style={{ width: '100%', marginTop: 6, padding: 10, border: '1px solid #d1d5db', borderRadius: 8 }} />
              </label>
              <label>
                Intervallo normale
                <input value={examTypeForm.normalRange} onChange={(e) => setExamTypeForm(prev => ({ ...prev, normalRange: e.target.value }))} placeholder="es. 70–100 mg/dL" style={{ width: '100%', marginTop: 6, padding: 10, border: '1px solid #d1d5db', borderRadius: 8 }} />
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 22 }}>
              <button type="button" onClick={() => setShowExamTypeForm(false)} style={{ padding: '10px 16px', borderRadius: 10, border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer' }}>Annulla</button>
              <button type="button" disabled={isSaving} onClick={handleCreateExamType} style={{ padding: '10px 16px', borderRadius: 10, border: 'none', background: 'var(--color-primary)', color: '#fff', cursor: 'pointer' }}>{isSaving ? 'Salvataggio...' : 'Crea tipo di esame'}</button>
            </div>
          </div>
        </div>
      )}
        </div>
      </div>
    </div>
  );
};

export default ExamsPage;
