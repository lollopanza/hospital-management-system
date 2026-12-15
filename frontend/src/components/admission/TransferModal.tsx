import React, { useState } from 'react';
import { Admission, Ward, TransferAdmissionPayload } from '../../services/admission.service';

interface TransferModalProps {
  admission?: Admission;
  wards: Ward[];
  isOpen: boolean;
  isLoading?: boolean;
  canForce?: boolean;
  onClose: () => void;
  onSubmit: (data: TransferAdmissionPayload) => Promise<void>;
}

export const TransferModal: React.FC<TransferModalProps> = ({
  admission,
  wards,
  isOpen,
  isLoading = false,
  canForce = false,
  onClose,
  onSubmit
}) => {
  const [newWardId, setNewWardId] = useState<string | number>(
    // admission may come enriched with a `detail` object from the backend
    // prefer the detail ward id when available
    (admission as any)?.detail?.ward_id ?? admission?.ward_id ?? ''
  );
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [force, setForce] = useState(false);

  // Keep local state in sync when the selected admission changes
  React.useEffect(() => {
    setNewWardId((admission as any)?.detail?.ward_id ?? admission?.ward_id ?? '');
    setReason('');
    setForce(false);
    setError('');
  }, [admission]);

  if (!isOpen || !admission) {
    return null;
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!newWardId) {
      setError('Seleziona un reparto di destinazione.');
      return;
    }

    // Normalize comparison: admission might be enriched (detail) and ids can be strings
    const currentWard = String((admission as any)?.detail?.ward_id ?? admission.ward_id ?? '');
    if (String(newWardId) === currentWard) {
      setError('Seleziona un reparto diverso da quello attuale.');
      return;
    }

    if (force && !reason.trim()) {
      setError('Indica il motivo del trasferimento forzato.');
      return;
    }

    try {
      await onSubmit({ newWardId: String(newWardId), reason: reason.trim() || undefined, force });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante il trasferimento del ricovero.');
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
      <div style={{ width: '100%', maxWidth: 520, background: '#fff', borderRadius: 16, padding: 24, boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
        <h3 style={{ marginTop: 0 }}>Trasferimento ricovero</h3>
        <p style={{ margin: '4px 0 16px' }}>
          <strong>{admission.patient_name || admission.patient_id}</strong> from <strong>{(admission as any)?.detail?.ward_name ?? admission.ward_name ?? admission.ward_id}</strong>
        </p>

        {error && <div style={{ marginBottom: 14, color: '#b91c1c', background: '#fee2e2', padding: 12, borderRadius: 10 }}>{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 16 }}>
          <label style={{ display: 'block' }}>
            Reparto di destinazione
            <select
              value={newWardId}
              onChange={(e) => setNewWardId(e.target.value)}
              disabled={isLoading}
              style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 8, border: '1px solid #ccc' }}
              required
            >
              <option value="">Seleziona un reparto</option>
              {wards.map((ward) => (
                <option key={ward.id} value={ward.id}>
                  {ward.name}
                </option>
              ))}
            </select>
          </label>

          {canForce && (
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 10, border: '1px solid #f59e0b', background: '#fffbeb', color: '#92400e' }}>
              <input
                type="checkbox"
                checked={force}
                onChange={(e) => setForce(e.target.checked)}
                disabled={isLoading}
                style={{ marginTop: 3 }}
              />
              <span>
                <strong>Forza il trasferimento senza letto disponibile</strong><br />
                Il ricovero verrà spostato nel nuovo reparto e resterà evidenziato come eccezione operativa finché non sarà assegnato un letto.
              </span>
            </label>
          )}

          <label style={{ display: 'block' }}>
            Motivo del trasferimento
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={isLoading}
              style={{ width: '100%', minHeight: 100, marginTop: 8, padding: 10, borderRadius: 8, border: '1px solid #ccc' }}
            />
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button type="button" onClick={onClose} disabled={isLoading} style={{ padding: '10px 16px', borderRadius: 8, border: '1px solid #ccc', background: '#fff', cursor: 'pointer' }}>
              Annulla
            </button>
            <button type="submit" disabled={isLoading} style={{ padding: '10px 16px', borderRadius: 8, border: 'none', background: 'var(--color-primary)', color: '#fff', cursor: 'pointer' }}>
              {isLoading ? 'Salvataggio...' : 'Conferma trasferimento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
