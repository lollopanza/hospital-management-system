import React, { useContext, useEffect, useState } from 'react';
import AdmissionService, {
  Admission,
  CreateAdmissionPayload,
  Doctor,
  Ward,
  DischargeAdmissionPayload,
  TransferAdmissionPayload
} from '../services/admission.service';
import { AuthContext } from '../context/AuthContext';
import { AdmissionForm } from '../components/admission/AdmissionForm';
import { AdmissionList } from '../components/admission/AdmissionList';
import { DischargeModal } from '../components/admission/DischargeModal';
import { TransferModal } from '../components/admission/TransferModal';
import { normalizeRole } from '../config/roleAccess';
import { getDoctorDisplayName } from '../services/doctor.service';

const AdmissionPage: React.FC = () => {
  const { user } = useContext(AuthContext);
  const normalizedRole = normalizeRole(user?.role);
  const isInactiveDoctor = Boolean(user?.isInactiveDoctor);
  const canTransferAdmission = !isInactiveDoctor && (normalizedRole === 'admin' || normalizedRole === 'head_doctor');
  const canDischargeAdmission = ['admin', 'head_doctor', 'doctor'].includes(String(normalizedRole));
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [selectedAdmission, setSelectedAdmission] = useState<Admission | undefined>(undefined);
  const [showForm, setShowForm] = useState(false);
  const [showDischargeModal, setShowDischargeModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [filterDoctorId, setFilterDoctorId] = useState('');
  const [filterWardId, setFilterWardId] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isInactiveDoctor) loadContextData();
  }, [isInactiveDoctor]);

  useEffect(() => {
    if (isInactiveDoctor || normalizedRole === 'doctor') {
      setFilterDoctorId(String(user?.doctorId || user?.id || ''));
      setFilterWardId('');
    }
  }, [user, normalizedRole, isInactiveDoctor]);

  useEffect(() => {
    loadAdmissions();
  }, [filterDoctorId, filterWardId]);

  const loadContextData = async () => {
    try {
      const [doctorList, wardList] = await Promise.all([
        AdmissionService.getDoctors(),
        AdmissionService.getWards()
      ]);
      setDoctors(doctorList);
      setWards(wardList);
    } catch (err) {
      console.error(err);
      setError('Impossibile caricare medici o reparti.');
    }
  };

  const loadAdmissions = async () => {
    if (!filterWardId && !filterDoctorId) {
      setAdmissions([]);
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const list = await AdmissionService.listAdmissions({
        wardId: filterWardId || undefined,
        doctorId: filterWardId ? undefined : filterDoctorId || undefined,
        limit: 50,
        page: 1
      });
      setAdmissions(list);
    } catch (err) {
      console.error(err);
      setError('Impossibile caricare i ricoveri.');
      setAdmissions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdmissionSubmit = async (data: CreateAdmissionPayload) => {
    setIsSubmitting(true);
    setError('');

    try {
      await AdmissionService.admitPatient(data);
      setShowForm(false);
      await loadAdmissions();
    } catch (err) {
      console.error(err);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDischargeSubmit = async (data: DischargeAdmissionPayload) => {
    if (!selectedAdmission) return;
    setIsSubmitting(true);
    setError('');

    try {
      await AdmissionService.dischargeAdmission(selectedAdmission.id, data);
      await loadAdmissions();
    } catch (err) {
      console.error(err);
      throw err;
    } finally {
      setIsSubmitting(false);
      setShowDischargeModal(false);
      setSelectedAdmission(undefined);
    }
  };

  const handleTransferSubmit = async (data: TransferAdmissionPayload) => {
    if (!selectedAdmission) return;
    setIsSubmitting(true);
    setError('');

    try {
      await AdmissionService.transferAdmission(selectedAdmission.id, data);
      await loadAdmissions();
    } catch (err) {
      console.error(err);
      throw err;
    } finally {
      setIsSubmitting(false);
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
          <h1 style={{ margin: 0 }}>Gestione Ricoveri</h1>
          <p style={{ margin: '8px 0 0', color: '#4b5563' }}>
            {isInactiveDoctor
              ? 'Completa i ricoveri che ti erano stati assegnati prima della disattivazione.'
              : 'Ricovera pazienti, dimettili o trasferiscili tra reparti.'}
          </p>
        </div>
        {!isInactiveDoctor && <button
          onClick={() => setShowForm(true)}
          style={{ padding: '12px 20px', borderRadius: 10, border: 'none', background: 'var(--color-primary)', color: '#fff', cursor: 'pointer' }}
        >
          ➕ Nuovo ricovero
        </button>}
      </div>

      {error && (
        <div style={{ marginBottom: 20, padding: 16, background: '#fee2e2', color: '#b91c1c', borderRadius: 10 }}>
          {error}
        </div>
      )}

      {!isInactiveDoctor && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
        <label style={{ display: 'block' }}>
          Filtra per medico
          <select
            value={filterDoctorId}
            onChange={(e) => setFilterDoctorId(e.target.value)}
            disabled={normalizedRole === 'doctor'}
            style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 8, border: '1px solid #d1d5db' }}
          >
            <option value="">Seleziona medico</option>
            {doctors.map((doctor) => (
              <option key={doctor.id} value={doctor.id}>
                {getDoctorDisplayName(doctor)}{doctor.specialization ? ` — ${doctor.specialization}` : ''}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: 'block' }}>
          Filtra per reparto
          <select
            value={filterWardId}
            onChange={(e) => setFilterWardId(e.target.value)}
            style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 8, border: '1px solid #d1d5db' }}
          >
            <option value="">Seleziona reparto</option>
            {wards.map((ward) => (
              <option key={ward.id} value={ward.id}>{ward.name}</option>
            ))}
          </select>
        </label>
      </div>}

      <div style={{ marginBottom: 24 }}>
        <AdmissionList
          admissions={admissions}
          isLoading={isLoading}
          onDischarge={(admission) => {
            setSelectedAdmission(admission);
            setShowDischargeModal(true);
          }}
          onTransfer={(admission) => {
            setSelectedAdmission(admission);
            setShowTransferModal(true);
          }}
          canTransfer={canTransferAdmission}
          canDischarge={canDischargeAdmission}
        />
      </div>

      {showForm && !isInactiveDoctor && (
        <AdmissionForm
          doctors={doctors.filter((doctor) => doctor.isAvailable !== false)}
          wards={wards}
          onSubmit={handleAdmissionSubmit}
          onCancel={() => setShowForm(false)}
          isLoading={isSubmitting}
        />
      )}

      <DischargeModal
        admission={selectedAdmission}
        isOpen={showDischargeModal}
        isLoading={isSubmitting}
        canForce={canTransferAdmission}
        onClose={() => {
          setShowDischargeModal(false);
          setSelectedAdmission(undefined);
        }}
        onSubmit={handleDischargeSubmit}
      />

      <TransferModal
        admission={selectedAdmission}
        wards={wards}
        isOpen={showTransferModal}
        isLoading={isSubmitting}
        onClose={() => {
          setShowTransferModal(false);
          setSelectedAdmission(undefined);
        }}
        onSubmit={handleTransferSubmit}
      />
        </div>
      </div>
    </div>
  );
};

export default AdmissionPage;
