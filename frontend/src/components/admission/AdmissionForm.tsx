import React, { useState, useEffect } from 'react';
import { Doctor, Ward, CreateAdmissionPayload } from '../../services/admission.service';
import AdmissionService from '../../services/admission.service';
import PatientService, { Patient } from '../../services/patient.service';
import { getDoctorDisplayName } from '../../services/doctor.service';

interface AdmissionFormProps {
  doctors: Doctor[];
  wards: Ward[];
  onSubmit: (data: CreateAdmissionPayload) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

export const AdmissionForm: React.FC<AdmissionFormProps> = ({
  doctors,
  wards,
  onSubmit,
  onCancel,
  isLoading = false
}) => {
  const [formData, setFormData] = useState<CreateAdmissionPayload>({
    patientId: '',
    doctorId: doctors[0]?.id?.toString() || '',
    wardId: wards[0]?.id?.toString() || '',
    reason: '',
    diagnosis: '',
    notes: ''
  });
  const [error, setError] = useState('');
  const [doctorWards, setDoctorWards] = useState<Ward[]>([]);
  const [isLoadingWards, setIsLoadingWards] = useState(false);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [isLoadingPatients, setIsLoadingPatients] = useState(false);

  // Carica i pazienti attivi al mount
  useEffect(() => {
    const loadPatients = async () => {
      setIsLoadingPatients(true);
      try {
        const allPatients = await PatientService.getAllPatients();
        const activePatients = allPatients.filter(p => p.status === 'Attivo');
        setPatients(activePatients);
      } catch (err) {
        console.error('Errore nel caricamento pazienti:', err);
        setPatients([]);
      } finally {
        setIsLoadingPatients(false);
      }
    };

    loadPatients();
  }, []);

  // Carica i reparti quando cambia il medico selezionato
  useEffect(() => {
    let cancelled = false;

    const loadWardsForSelectedDoctor = async () => {
      if (!formData.doctorId) {
        setDoctorWards(wards);
        return;
      }

      const selectedDoctorId = Number(formData.doctorId);
      const selectedDoctor = doctors.find((doctor) => doctor.id === selectedDoctorId);
      const assignedWardId = selectedDoctor?.wardIds?.[0] ?? selectedDoctor?.wards?.[0]?.id;
      const assignedWard = assignedWardId
        ? wards.find((ward) => ward.id === Number(assignedWardId))
        : undefined;

      // La lista dei medici contiene già il reparto: lo selezioniamo subito,
      // senza attendere la chiamata di dettaglio.
      if (assignedWard) {
        setDoctorWards([assignedWard]);
        setFormData((prev) => prev.doctorId === formData.doctorId
          ? { ...prev, wardId: String(assignedWard.id) }
          : prev
        );
      }

      setIsLoadingWards(true);
      try {
        const wardsForDoctor = await AdmissionService.getWardsForDoctor(selectedDoctorId);
        if (cancelled) return;
        
        if (wardsForDoctor.length > 0) {
          setDoctorWards(wardsForDoctor);
          setFormData((prev) => prev.doctorId === formData.doctorId
            ? { ...prev, wardId: String(wardsForDoctor[0].id) }
            : prev
          );
        } else {
          // Se il medico non ha reparti assegnati, mostra tutti i reparti
          setDoctorWards(assignedWard ? [assignedWard] : wards);
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Errore nel caricamento reparti:', err);
        if (!assignedWard) setDoctorWards(wards);
      } finally {
        if (!cancelled) setIsLoadingWards(false);
      }
    };

    loadWardsForSelectedDoctor();
    return () => { cancelled = true; };
  }, [formData.doctorId, doctors, wards]);

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      doctorId: prev.doctorId || doctors[0]?.id?.toString() || '',
      wardId: prev.wardId || wards[0]?.id?.toString() || ''
    }));
  }, [doctors, wards]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    if (name === 'doctorId') {
      const selectedDoctor = doctors.find((doctor) => doctor.id === Number(value));
      const assignedWardId = selectedDoctor?.wardIds?.[0] ?? selectedDoctor?.wards?.[0]?.id;
      const assignedWard = assignedWardId
        ? wards.find((ward) => ward.id === Number(assignedWardId))
        : undefined;

      if (assignedWard) setDoctorWards([assignedWard]);
      setFormData((prev) => ({
        ...prev,
        doctorId: value,
        wardId: assignedWard ? String(assignedWard.id) : prev.wardId
      }));
      return;
    }

    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const validate = (): boolean => {
    if (!formData.patientId.trim()) {
      setError('L’ID del paziente è obbligatorio.');
      return false;
    }
    if (!formData.doctorId) {
      setError('Seleziona un medico.');
      return false;
    }
    if (!formData.wardId) {
      setError('Seleziona un reparto.');
      return false;
    }
    if (!formData.reason.trim()) {
      setError('Il motivo del ricovero è obbligatorio.');
      return false;
    }
    return true;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!validate()) {
      return;
    }

    try {
      await onSubmit(formData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to admit patient.');
    }
  };

  return (
    <div style={{ maxWidth: 760, width: '100%', background: '#fff', padding: 24, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.08)' }}>
      <h2 style={{ marginBottom: 16 }}>Nuovo ricovero</h2>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            marginBottom: 16,
            color: '#991b1b',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            padding: 14,
            borderRadius: 10
          }}
        >
          <span aria-hidden="true" style={{ fontSize: 18, lineHeight: 1.3 }}>⚠️</span>
          <div>
            <strong style={{ display: 'block', marginBottom: 2 }}>Operazione non completata</strong>
            <span>{error}</span>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gap: 16 }}>
          <label style={{ display: 'block' }}>
            Paziente {isLoadingPatients && '(caricamento...)'}
            <select
              name="patientId"
              value={formData.patientId}
              onChange={handleChange}
              disabled={isLoading || isLoadingPatients}
              style={{ width: '100%', padding: 10, marginTop: 8, borderRadius: 8, border: '1px solid #ccc' }}
              required
            >
              <option value="">Seleziona paziente</option>
              {patients
                .sort((a, b) => {
                  const surnameA = (a.surname || '').toLowerCase();
                  const surnameB = (b.surname || '').toLowerCase();
                  return surnameA.localeCompare(surnameB);
                })
                .map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.surname} {patient.name}
                  </option>
                ))}
            </select>
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <label style={{ display: 'block' }}>
              Medico
              <select
                name="doctorId"
                value={formData.doctorId}
                onChange={handleChange}
                disabled={isLoading}
                style={{ width: '100%', padding: 10, marginTop: 8, borderRadius: 8, border: '1px solid #ccc' }}
                required
              >
                <option value="">Seleziona medico</option>
                {doctors
                  .filter((doctor) => doctor.isAvailable !== false)
                  .sort((a, b) => {
                    const nameA = getDoctorDisplayName(a).toLowerCase();
                    const nameB = getDoctorDisplayName(b).toLowerCase();
                    return nameA.localeCompare(nameB);
                  })
                  .map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {getDoctorDisplayName(doctor)}{doctor.specialization ? ` — ${doctor.specialization}` : ''}
                    </option>
                  ))}
              </select>
            </label>

            <label style={{ display: 'block' }}>
              Reparto {isLoadingWards && '(caricamento...)'}
              <select
                name="wardId"
                value={formData.wardId}
                onChange={handleChange}
                disabled={isLoading || isLoadingWards}
                style={{ width: '100%', padding: 10, marginTop: 8, borderRadius: 8, border: '1px solid #ccc' }}
                required
              >
                <option value="">Seleziona reparto</option>
                {doctorWards.length > 0 ? (
                  doctorWards
                    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
                    .map((ward) => (
                      <option key={ward.id} value={ward.id}>
                        {ward.name}
                      </option>
                    ))
                ) : (
                  wards
                    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
                    .map((ward) => (
                      <option key={ward.id} value={ward.id}>
                        {ward.name}
                      </option>
                    ))
                )}
              </select>
            </label>
          </div>

          <label style={{ display: 'block' }}>
            Motivo del ricovero
            <textarea
              name="reason"
              value={formData.reason}
              onChange={handleChange}
              disabled={isLoading}
              style={{ width: '100%', minHeight: 100, padding: 10, marginTop: 8, borderRadius: 8, border: '1px solid #ccc' }}
              required
            />
          </label>

          <label style={{ display: 'block' }}>
            Diagnosi
            <textarea
              name="diagnosis"
              value={formData.diagnosis || ''}
              onChange={handleChange}
              disabled={isLoading}
              style={{ width: '100%', minHeight: 80, padding: 10, marginTop: 8, borderRadius: 8, border: '1px solid #ccc' }}
            />
          </label>

          <label style={{ display: 'block' }}>
            Note
            <textarea
              name="notes"
              value={formData.notes || ''}
              onChange={handleChange}
              disabled={isLoading}
              style={{ width: '100%', minHeight: 80, padding: 10, marginTop: 8, borderRadius: 8, border: '1px solid #ccc' }}
            />
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button type="button" onClick={onCancel} disabled={isLoading} style={{ padding: '10px 16px', borderRadius: 8, border: '1px solid #ccc', background: '#fff', cursor: 'pointer' }}>
              Annulla
            </button>
            <button type="submit" disabled={isLoading} style={{ padding: '10px 16px', borderRadius: 8, border: 'none', background: 'var(--color-primary)', color: '#fff', cursor: 'pointer' }}>
              {isLoading ? 'Salvataggio...' : 'Ricovera paziente'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
