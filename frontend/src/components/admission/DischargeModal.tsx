import React, { useState } from 'react';
import { Admission, DischargeAdmissionPayload } from '../../services/admission.service';

function localDateValue(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

interface DischargeModalProps {
  admission?: Admission;
  isOpen: boolean;
  isLoading?: boolean;
  onClose: () => void;
  onSubmit: (data: DischargeAdmissionPayload) => Promise<void>;
}

export const DischargeModal: React.FC<DischargeModalProps> = ({
  admission,
  isOpen,
  isLoading = false,
  onClose,
  onSubmit
}) => {
  const [outcome, setOutcome] = useState<DischargeAdmissionPayload['outcome']>('discharged_home');
  const [dischargeDate, setDischargeDate] = useState(localDateValue());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  if (!isOpen || !admission) {
    return null;
  }

  const admissionDate = new Date(admission.admission_date);
  const minimumDischargeDate = Number.isNaN(admissionDate.getTime())
    ? undefined
    : localDateValue(admissionDate);
  const isFutureAdmission = !Number.isNaN(admissionDate.getTime()) && admissionDate.getTime() > Date.now();
  const isBeforeAdmission = Boolean(minimumDischargeDate && dischargeDate < minimumDischargeDate);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (isFutureAdmission) {
      setError('La dimissione sarà disponibile dopo l’inizio effettivo del ricovero.');
      return;
    }

    if (isBeforeAdmission) {
      setError('La dimissione non può precedere la data di ricovero.');
      return;
    }

    try {
      await onSubmit({ outcome, dischargeDate, notes: notes.trim() || undefined });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to discharge patient');
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
      <div style={{ width: '100%', maxWidth: 520, background: '#fff', borderRadius: 16, padding: 24, boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
        <h3 style={{ marginTop: 0 }}>Dimissione ricovero</h3>
        <p style={{ margin: '4px 0 16px' }}><strong>{admission.patient_name || admission.patient_id}</strong> from <strong>{admission.ward_name || admission.ward_id}</strong></p>

        {error && <div style={{ marginBottom: 14, color: '#b91c1c', background: '#fee2e2', padding: 12, borderRadius: 10 }}>{error}</div>}

        {isFutureAdmission && (
          <div style={{ marginBottom: 14, color: '#92400e', background: '#fef3c7', border: '1px solid #fde68a', padding: 12, borderRadius: 10, fontWeight: 700 }}>
            Ricovero futuro: la dimissione sarà disponibile dopo l’inizio del ricovero.
          </div>
        )}

        {isBeforeAdmission && !isFutureAdmission && (
          <div style={{ marginBottom: 14, color: '#92400e', background: '#fef3c7', border: '1px solid #fde68a', padding: 12, borderRadius: 10 }}>
            Seleziona una data uguale o successiva alla data di ricovero.
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 16 }}>
          <label style={{ display: 'block' }}>
            Esito
            <select value={outcome} onChange={(e) => setOutcome(e.target.value as DischargeAdmissionPayload['outcome'])} disabled={isLoading} style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 8, border: '1px solid #ccc' }}>
              <option value="discharged_home">Dimesso a casa</option>
              <option value="transferred_facility">Trasferito a struttura</option>
              <option value="deceased">Deceduto</option>
            </select>
          </label>

          <label style={{ display: 'block' }}>
            Data dimissione
            <input
              type="date"
              value={dischargeDate}
              onChange={(e) => setDischargeDate(e.target.value)}
              min={minimumDischargeDate}
              max={localDateValue()}
              disabled={isLoading}
              style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 8, border: '1px solid #ccc' }}
              required
            />
          </label>

          <label style={{ display: 'block' }}>
            Note
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isLoading}
              style={{ width: '100%', minHeight: 100, marginTop: 8, padding: 10, borderRadius: 8, border: '1px solid #ccc' }}
            />
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button type="button" onClick={onClose} disabled={isLoading} style={{ padding: '10px 16px', borderRadius: 8, border: '1px solid #ccc', background: '#fff', cursor: 'pointer' }}>
              Annulla
            </button>
            <button type="submit" disabled={isLoading || isFutureAdmission || isBeforeAdmission} style={{ padding: '10px 16px', borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', cursor: isLoading || isFutureAdmission || isBeforeAdmission ? 'not-allowed' : 'pointer', opacity: isLoading || isFutureAdmission || isBeforeAdmission ? 0.6 : 1 }}>
              {isLoading ? 'Salvataggio...' : 'Conferma dimissione'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
