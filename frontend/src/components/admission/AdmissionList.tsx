import React from 'react';
import { Admission } from '../../services/admission.service';

interface AdmissionListProps {
  admissions: Admission[];
  isLoading?: boolean;
  onDischarge: (admission: Admission) => void;
  onTransfer: (admission: Admission) => void;
  canDischarge?: boolean;
  canTransfer?: boolean;
}

export const AdmissionList: React.FC<AdmissionListProps> = ({
  admissions,
  isLoading = false,
  onDischarge,
  onTransfer,
  canDischarge = true,
  canTransfer = false
}) => {
  if (isLoading) {
    return <p>Loading admissions...</p>;
  }

  if (!admissions || admissions.length === 0) {
    return (
      <div style={{ padding: 24, background: '#fff', borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}>
        <p style={{ margin: 0 }}>Nessun ricovero attivo trovato.</p>
      </div>
    );
  }

  return (
    <div style={{ overflowX: 'auto', background: '#fff', borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.06)', padding: 0 }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#f3f4f6', textAlign: 'left' }}>
            <th style={{ padding: 14 }}>ID ricovero</th>
            <th style={{ padding: 14 }}>Paziente</th>
            <th style={{ padding: 14 }}>Medico</th>
            <th style={{ padding: 14 }}>Reparto</th>
            <th style={{ padding: 14 }}>Stato</th>
            <th style={{ padding: 14 }}>Data ricovero</th>
            <th style={{ padding: 14 }}>Azioni</th>
          </tr>
        </thead>
        <tbody>
          {admissions.map((admission) => (
            <tr key={admission.id} style={{ borderTop: '1px solid #e5e7eb', background: admission.transfer_without_bed ? '#fffbeb' : undefined }}>
              <td style={{ padding: 14, verticalAlign: 'top' }}>{admission.id}</td>
              <td style={{ padding: 14, verticalAlign: 'top' }}>
                {admission.patient_name ? `${admission.patient_name} ${admission.patient_surname || ''}` : admission.patient_id}
              </td>
              <td style={{ padding: 14, verticalAlign: 'top' }}>{admission.doctor_name || admission.doctor_id}</td>
              <td style={{ padding: 14, verticalAlign: 'top' }}>{(admission as any)?.detail?.ward_name ?? admission.ward_name ?? admission.ward_id}</td>
              <td style={{ padding: 14, verticalAlign: 'top', textTransform: 'capitalize' }}>
                {admission.status}
                {Boolean(admission.transfer_without_bed) && (
                  <div title={admission.operational_exception || undefined} style={{ marginTop: 6, display: 'inline-block', padding: '4px 7px', borderRadius: 999, background: '#fef3c7', color: '#92400e', fontSize: 12, fontWeight: 700, textTransform: 'none' }}>
                    ⚠ Eccezione: letto da assegnare
                  </div>
                )}
              </td>
              <td style={{ padding: 14, verticalAlign: 'top' }}>{new Date(admission.admission_date).toLocaleDateString()}</td>
              <td style={{ padding: 14, verticalAlign: 'top' }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {admission.status === 'active' && canDischarge && (
                    <button
                      onClick={() => onDischarge(admission)}
                      style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#f97316', color: '#fff', cursor: 'pointer' }}
                    >
                      Dimetti
                    </button>
                  )}
                  {admission.status === 'active' && canTransfer && (
                    <button
                      onClick={() => onTransfer(admission)}
                      style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: 'var(--color-primary)', color: '#fff', cursor: 'pointer' }}
                    >
                      Trasferisci
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
