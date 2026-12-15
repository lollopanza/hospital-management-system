import React, { useEffect, useState } from 'react';
import wardService, { Ward, DoctorAssignment, Bed } from '../services/ward.service';
import { doctorService, Doctor, getDoctorDisplayName, isDoctorActive } from '../services/doctor.service';
import reportService, { WardBedStatus } from '../services/report.service';
import { useAuth } from '../hooks/useAuth';

// ─── Helper componenti inline ────────────────────────────────────────────────

const BedStatusBar: React.FC<{ available: number; occupied: number; maintenance: number; total: number }> = ({
  available, occupied, maintenance, total,
}) => {
  if (!total) return <span style={{ color: '#9ca3af', fontSize: 12 }}>—</span>;
  const pctOcc  = Math.round((occupied    / total) * 100);
  const pctMnt  = Math.round((maintenance / total) * 100);
  const pctAvl  = 100 - pctOcc - pctMnt;
  return (
    <div>
      <div style={{ display: 'flex', height: 10, borderRadius: 6, overflow: 'hidden', gap: 1 }}>
        <div style={{ width: `${pctOcc}%`, background: '#ef4444' }} title={`Occupati: ${occupied}`} />
        <div style={{ width: `${pctMnt}%`, background: '#f59e0b' }} title={`Manutenzione: ${maintenance}`} />
        <div style={{ width: `${pctAvl}%`, background: '#10b981' }} title={`Disponibili: ${available}`} />
      </div>
      <div style={{ display: 'flex', gap: 12, marginTop: 4, fontSize: 11, color: '#6b7280' }}>
        <span style={{ color: '#059669' }}>▪ {available} liberi</span>
        <span style={{ color: '#dc2626' }}>▪ {occupied} occupati</span>
        {maintenance > 0 && <span style={{ color: '#d97706' }}>▪ {maintenance} manutenzione</span>}
      </div>
    </div>
  );
};

// ─── Componente principale ────────────────────────────────────────────────────

const WardPage: React.FC = () => {
  const { user } = useAuth();
  const canManageBeds = user?.role === 'admin' || user?.role === 'head_doctor';
  const [wards, setWards] = useState<Ward[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [wardBedStatus, setWardBedStatus] = useState<WardBedStatus[]>([]);

  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState(10);
  const [capacityWardId, setCapacityWardId] = useState<number | undefined>(undefined);
  const [additionalCapacity, setAdditionalCapacity] = useState(1);
  const [selectedHeadDoctor, setSelectedHeadDoctor] = useState<number | undefined>(undefined);
  const [selectedWard, setSelectedWard] = useState<number | undefined>(undefined);
  const [selectedDoctorForAssignment, setSelectedDoctorForAssignment] = useState<number | undefined>(undefined);
  const [hoursPerWeek, setHoursPerWeek] = useState(40);
  const [wardDoctors, setWardDoctors] = useState<DoctorAssignment[]>([]);
  const [maintenanceWardId, setMaintenanceWardId] = useState<number | undefined>(undefined);
  const [beds, setBeds] = useState<Bed[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => { loadData(); }, []);
  useEffect(() => { if (selectedWard) loadWardDoctors(selectedWard); }, [selectedWard]);
  useEffect(() => {
    if (canManageBeds && maintenanceWardId) {
      loadBedsForWard(maintenanceWardId);
    } else {
      setBeds([]);
    }
  }, [canManageBeds, maintenanceWardId]);

  const loadData = async () => {
    setIsLoading(true);
    setError('');
    try {
      const [wardList, doctorList] = await Promise.all([
        wardService.getWards(),
        doctorService.getDoctors(),
      ]);
      setWards(wardList);
      setDoctors(doctorList);
      if (canManageBeds) {
        setMaintenanceWardId((current) =>
          current && wardList.some((ward) => ward.id === current)
            ? current
            : wardList[0]?.id
        );
      }

      // v_ward_bed_status – non bloccante se l'endpoint non è disponibile
      try {
        const beds = await reportService.getWardBedStatus();
        setWardBedStatus(beds);
      } catch (_) { /* endpoint non ancora disponibile */ }
    } catch (err) {
      console.error(err);
      setError('Impossibile caricare i dati di reparti e medici.');
    } finally {
      setIsLoading(false);
    }
  };

  const loadWardDoctors = async (wardId: number) => {
    try {
      const docs = await wardService.getDoctorsForWard(wardId);
      setWardDoctors(docs);
    } catch (err) {
      console.error(err);
      setError('Impossibile caricare i medici del reparto.');
    }
  };

  const loadBedsForWard = async (wardId: number) => {
    try {
      const wardBeds = await wardService.getBedsForWard(wardId);
      setBeds(wardBeds);
    } catch (err) {
      console.error(err);
      setBeds([]);
      setError('Impossibile caricare i letti del reparto.');
    }
  };

  const handleToggleBedMaintenance = async (bed: Bed) => {
    if (bed.status === 'occupied' || !maintenanceWardId) return;

    const nextStatus = bed.status === 'maintenance' ? 'available' : 'maintenance';
    setIsSaving(true); setError(''); setMessage('');
    try {
      await wardService.updateBedStatus(bed.id, nextStatus);
      setMessage(
        nextStatus === 'maintenance'
          ? `Letto ${bed.bed_number} messo in manutenzione.`
          : `Letto ${bed.bed_number} nuovamente disponibile.`
      );
      await Promise.all([loadBedsForWard(maintenanceWardId), loadData()]);
    } catch (err) {
      console.error(err);
      setError((err as any)?.response?.data?.message || 'Impossibile aggiornare lo stato del letto.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateWard = async () => {
    if (!name.trim()) { setError('Il nome del reparto è obbligatorio.'); return; }
    if (capacity < 5)  { setError('La capacità deve essere almeno 5.'); return; }
    setIsSaving(true); setError(''); setMessage('');
    try {
      await wardService.createWard({ name: name.trim(), capacity, headDoctorId: selectedHeadDoctor });
      setName(''); setCapacity(10); setSelectedHeadDoctor(undefined);
      setMessage('Reparto creato con successo.');
      await loadData();
    } catch (err) {
      console.error(err); setError('Impossibile creare il reparto.');
    } finally { setIsSaving(false); }
  };

  const handleIncreaseWardCapacity = async () => {
    if (!capacityWardId) {
      setError('Seleziona un reparto.');
      return;
    }
    if (!Number.isInteger(additionalCapacity) || additionalCapacity <= 0) {
      setError('Il numero di posti letto da aggiungere deve essere maggiore di zero.');
      return;
    }

    setIsSaving(true); setError(''); setMessage('');
    try {
      const bedsAdded = additionalCapacity;
      const updatedWard = await wardService.increaseCapacity(
        capacityWardId,
        bedsAdded
      );
      setWards((currentWards) =>
        currentWards.map((ward) =>
          ward.id === capacityWardId
            ? {
                ...ward,
                ...updatedWard,
                capacity: Number(updatedWard.capacity)
              }
            : ward
        )
      );
      setWardBedStatus((currentStatus) =>
        currentStatus.map((status) =>
          status.ward_id === capacityWardId
            ? {
                ...status,
                available_beds: Number(status.available_beds) + bedsAdded,
                total_beds: Number(status.total_beds) + bedsAdded
              }
            : status
        )
      );
      setAdditionalCapacity(1);
      setMessage(`Capienza aumentata a ${updatedWard.capacity} posti letto.`);
      if (maintenanceWardId === capacityWardId) {
        await loadBedsForWard(capacityWardId);
      }
      try {
        const refreshedBedStatus = await reportService.getWardBedStatus();
        setWardBedStatus(refreshedBedStatus);
      } catch (refreshError) {
        console.error('Impossibile aggiornare lo stato letti:', refreshError);
      }
    } catch (err) {
      console.error(err);
      setError(
        (err as any)?.response?.data?.message ||
        'Impossibile aumentare la capienza del reparto.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleAssignDoctorToWard = async () => {
    if (!selectedWard || !selectedDoctorForAssignment) { setError('Seleziona un reparto e un medico.'); return; }
    const ward = wards.find((item) => item.id === selectedWard);
    const maximumDoctors = ward ? Math.ceil(Number(ward.capacity) / 5) : 0;
    if (ward && wardDoctors.length >= maximumDoctors) {
      setError(
        `Limite raggiunto: il reparto può avere al massimo ${maximumDoctors} medici, primario compreso.`
      );
      return;
    }
    setIsSaving(true); setError(''); setMessage('');
    try {
      await wardService.assignDoctorToWard(selectedWard, selectedDoctorForAssignment, hoursPerWeek);
      setSelectedDoctorForAssignment(undefined); setHoursPerWeek(40);
      setMessage('Medico assegnato al reparto con successo.');
      await loadWardDoctors(selectedWard);
    } catch (err) {
      console.error(err);
      setError(
        (err as any)?.response?.data?.message ||
        'Impossibile assegnare il medico al reparto.'
      );
    } finally { setIsSaving(false); }
  };

  const handleRemoveDoctorFromWard = async (doctorId: number) => {
    if (!selectedWard) return;
    setIsSaving(true); setError(''); setMessage('');
    try {
      await wardService.removeDoctorFromWard(selectedWard, doctorId);
      setMessage('Medico rimosso dal reparto.');
      await loadWardDoctors(selectedWard);
    } catch (err) {
      console.error(err); setError('Impossibile rimuovere il medico dal reparto.');
    } finally { setIsSaving(false); }
  };

  const handleSetHeadDoctor = async () => {
    if (!selectedWard || !selectedHeadDoctor) { setError('Seleziona un reparto e un medico primario.'); return; }
    const isAssigned = wardDoctors.some((d) => d.doctor_id === selectedHeadDoctor);
    if (!isAssigned) {
      setError("Il medico deve essere prima assegnato al reparto (sezione 'Assegna Medico').");
      return;
    }
    setIsSaving(true); setError(''); setMessage('');
    try {
      await wardService.setHeadDoctor(selectedWard, selectedHeadDoctor);
      setMessage('Medico primario impostato con successo.');
      await loadData();
    } catch (err) {
      console.error(err); setError('Impossibile impostare il medico primario.');
    } finally { setIsSaving(false); }
  };

  const renderWardRows = () =>
    wards.map((ward) => {
      // Prefer head doctor name provided by the ward payload (from backend JOIN),
      // otherwise try to resolve from doctors list by id.
      const headNameFromWard = (ward as any).headDoctorName || (ward as any).head_doctor_name;
      const headSurnameFromWard = (ward as any).headDoctorSurname || (ward as any).head_doctor_surname;
      const headDoctor = headNameFromWard ? { name: headNameFromWard, surname: headSurnameFromWard } : doctors.find((d) => d.id === (ward as any).headDoctorId || (ward as any).head_doctor_id);
      const bedInfo    = wardBedStatus.find((b) => b.ward_id === ward.id);
      return (
        <tr key={ward.id}>
          <td style={{ padding: '12px 8px' }}>{ward.id}</td>
          <td style={{ padding: '12px 8px' }}><strong>{ward.name}</strong></td>
          <td style={{ padding: '12px 8px', textAlign: 'center' }}>{ward.capacity}</td>
          <td style={{ padding: '12px 8px', color: '#6b7280' }}>{headDoctor ? getDoctorDisplayName(headDoctor as any) : '—'}</td>
          <td style={{ padding: '12px 8px', minWidth: 200 }}>
            {bedInfo ? (
              <BedStatusBar
                available={Number(bedInfo.available_beds)}
                occupied={Number(bedInfo.occupied_beds)}
                maintenance={Number(bedInfo.maintenance_beds)}
                total={Number(bedInfo.total_beds)}
              />
            ) : (
              <span style={{ color: '#9ca3af', fontSize: 12 }}>—</span>
            )}
          </td>
        </tr>
      );
    });

  const activeDoctorIds     = new Set(doctors.filter(isDoctorActive).map((doctor) => doctor.id));
  const availableDoctors    = doctors.filter((doctor) =>
    isDoctorActive(doctor) &&
    !(doctor.wardIds?.length || doctor.wards?.length)
  );
  const selectedWardData    = wards.find((ward) => ward.id === selectedWard);
  const maximumWardDoctors  = selectedWardData
    ? Math.ceil(Number(selectedWardData.capacity) / 5)
    : 0;
  const wardDoctorLimitReached = Boolean(
    selectedWardData && wardDoctors.length >= maximumWardDoctors
  );

  const inputStyle: React.CSSProperties = {
    width: '100%', marginTop: 8, padding: '10px 12px',
    borderRadius: 10, border: '1px solid #d1d5db', fontSize: 14, boxSizing: 'border-box',
  };
  const btnStyle = (color: string): React.CSSProperties => ({
    padding: '11px 20px', borderRadius: 10, border: 'none',
    background: color, color: '#fff', cursor: 'pointer', fontSize: 14, fontWeight: 600,
  });

  return (
    <div style={{ minHeight: '100vh', padding: 24, maxWidth: 1200, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0, color: '#111827' }}>Gestione Reparti</h1>
        <p style={{ margin: '8px 0 0', color: 'var(--color-text-muted)' }}>
          Crea reparti, assegna medici, imposta il primario e monitora l'occupazione dei letti.
        </p>
      </div>

      {error   && <div style={{ marginBottom: 16, padding: 14, background: '#fee2e2', color: '#b91c1c', borderRadius: 10 }}>{error}</div>}
      {message && <div style={{ marginBottom: 16, padding: 14, background: '#d1fae5', color: '#065f46', borderRadius: 10 }}>{message}</div>}

      {/* ── Vista v_ward_bed_status – Stato letti ─────────────────────────── */}
      {wardBedStatus.length > 0 && (
        <section
          style={{
            background: '#fff',
            borderRadius: 14,
            padding: 20,
            boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
            marginBottom: 24,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 16 }}>
            <h2 style={{ margin: 0, color: '#111827', fontSize: 17 }}>Stato Letti per Reparto</h2>
            <span style={{
              fontSize: 11, color: '#6b7280', fontFamily: 'monospace',
              background: '#f3f4f6', padding: '2px 8px', borderRadius: 6,
            }}>
            </span>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
            gap: 14,
          }}>
            {wardBedStatus.map((w) => {
              const total = Number(w.total_beds) || 0;
              const occ   = Number(w.occupied_beds) || 0;
              const avl   = Number(w.available_beds) || 0;
              const mnt   = Number(w.maintenance_beds) || 0;
              const pct   = total > 0 ? Math.round((occ / total) * 100) : 0;
              const cardColor = pct >= 90 ? '#fee2e2' : pct >= 70 ? '#fef3c7' : '#d1fae5';
              const textColor = pct >= 90 ? '#b91c1c' : pct >= 70 ? '#92400e' : '#065f46';
              return (
                <div
                  key={w.ward_id}
                  style={{
                    padding: 16, borderRadius: 12,
                    background: cardColor,
                    border: `1px solid ${textColor}22`,
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#111827', marginBottom: 6 }}>{w.ward_name}</div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: textColor }}>{pct}%</div>
                  <div style={{ fontSize: 12, color: '#374151', marginTop: 2 }}>occupazione</div>
                  <div style={{ marginTop: 10, fontSize: 12, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <span>🛏 Tot: <strong>{total}</strong></span>
                    <span style={{ color: '#059669' }}>✔ Liberi: <strong>{avl}</strong></span>
                    <span style={{ color: '#dc2626' }}>✘ Occupati: <strong>{occ}</strong></span>
                    {mnt > 0 && <span style={{ color: '#d97706' }}>🔧 Manutenzione: <strong>{mnt}</strong></span>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Form: Crea reparto + Assegna medico ───────────────────────────── */}
      {canManageBeds && (
        <section style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 20, boxShadow: 'var(--shadow-card)', marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
            <div>
              <h2 style={{ margin: 0, color: '#111827', fontSize: 17 }}>Manutenzione letti</h2>
              <p style={{ margin: '6px 0 0', color: 'var(--color-text-muted)', fontSize: 13 }}>
                I letti occupati non possono essere messi in manutenzione.
              </p>
            </div>
            <label style={{ minWidth: 240, fontSize: 13, fontWeight: 600 }}>
              Reparto
              <select
                value={maintenanceWardId ?? ''}
                onChange={(e) => setMaintenanceWardId(e.target.value ? Number(e.target.value) : undefined)}
                style={inputStyle}
              >
                <option value="">Seleziona reparto</option>
                {wards.map((ward) => <option key={ward.id} value={ward.id}>{ward.name}</option>)}
              </select>
            </label>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: 680, borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--color-border)' }}>
                  <th style={{ padding: '10px 8px', textAlign: 'left' }}>Letto</th>
                  <th style={{ padding: '10px 8px', textAlign: 'left' }}>Stato</th>
                  <th style={{ padding: '10px 8px', textAlign: 'right' }}>Azione</th>
                </tr>
              </thead>
              <tbody>
                {beds.length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ padding: 20, textAlign: 'center', color: 'var(--color-text-muted)' }}>
                      {maintenanceWardId ? 'Nessun letto presente nel reparto.' : 'Seleziona un reparto.'}
                    </td>
                  </tr>
                ) : beds.map((bed) => {
                  const statusLabel = bed.status === 'available'
                    ? 'Disponibile'
                    : bed.status === 'maintenance'
                      ? 'Manutenzione'
                      : 'Occupato';
                  const statusColors = bed.status === 'available'
                    ? { background: 'var(--color-secondary-soft)', color: '#517c6c' }
                    : bed.status === 'maintenance'
                      ? { background: 'var(--color-warning-soft)', color: '#8d672f' }
                      : { background: 'var(--color-danger-soft)', color: '#9f4f59' };

                  return (
                    <tr key={bed.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                      <td style={{ padding: '12px 8px', fontWeight: 700 }}>{bed.bed_number}</td>
                      <td style={{ padding: '12px 8px' }}>
                        <span style={{ ...statusColors, display: 'inline-flex', padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700 }}>
                          {statusLabel}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                        {bed.status === 'occupied' ? (
                          <span style={{ color: 'var(--color-text-muted)', fontSize: 12 }}>Non modificabile</span>
                        ) : (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleToggleBedMaintenance(bed)}
                            style={btnStyle(bed.status === 'maintenance' ? 'var(--color-secondary)' : 'var(--color-warning)')}
                          >
                            {bed.status === 'maintenance' ? 'Rendi disponibile' : 'Metti in manutenzione'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="responsive-two-column" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
        {/* Crea reparto */}
        <div style={{ background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 4px 12px rgba(15,23,42,0.05)' }}>
          <h2 style={{ margin: '0 0 16px', color: '#111827', fontSize: 17 }}>Crea Nuovo Reparto</h2>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Nome reparto
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} />
          </label>
          <label style={{ display: 'block', marginBottom: 16 }}>
            Capacità
            <input type="number" min={5} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} style={inputStyle} />
          </label>
          <button type="button" disabled={isSaving} onClick={handleCreateWard} style={btnStyle('var(--color-primary)')}>
            {isSaving ? 'Salvataggio...' : 'Crea Reparto'}
          </button>
        </div>

        {canManageBeds && (
          <div style={{ background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 4px 12px rgba(15,23,42,0.05)' }}>
            <h2 style={{ margin: '0 0 8px', color: '#111827', fontSize: 17 }}>Aumenta Capienza Reparto</h2>
            <p style={{ margin: '0 0 16px', color: '#6b7280', fontSize: 13 }}>
              Aggiungi nuovi posti letto alla capienza massima.
            </p>
            <label style={{ display: 'block', marginBottom: 12 }}>
              Reparto
              <select
                value={capacityWardId ?? ''}
                onChange={(e) => setCapacityWardId(e.target.value ? Number(e.target.value) : undefined)}
                style={inputStyle}
              >
                <option value="">Seleziona reparto</option>
                {wards.map((ward) => (
                  <option key={ward.id} value={ward.id}>
                    {ward.name} — capienza attuale: {ward.capacity}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: 'block', marginBottom: 16 }}>
              Posti letto da aggiungere
              <input
                type="number"
                min={1}
                step={1}
                value={additionalCapacity}
                onChange={(e) => setAdditionalCapacity(Number(e.target.value))}
                style={inputStyle}
              />
            </label>
            <button
              type="button"
              disabled={isSaving || !capacityWardId}
              onClick={handleIncreaseWardCapacity}
              style={btnStyle('var(--color-secondary)')}
            >
              {isSaving ? 'Aggiornamento...' : 'Aumenta capienza'}
            </button>
          </div>
        )}

        {/* Assegna medico */}
        <div style={{ background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 4px 12px rgba(15,23,42,0.05)' }}>
          <h2 style={{ margin: '0 0 16px', color: '#111827', fontSize: 17 }}>Assegna Medico al Reparto</h2>
          {selectedWardData && (
            <p style={{
              margin: '0 0 12px',
              color: wardDoctorLimitReached ? '#b91c1c' : '#6b7280',
              fontSize: 13
            }}>
              Medici assegnati: <strong>{wardDoctors.length}/{maximumWardDoctors}</strong>
              {' '}(primario compreso)
            </p>
          )}
          <label style={{ display: 'block', marginBottom: 12 }}>
            Reparto
            <select value={selectedWard ?? ''} onChange={(e) => setSelectedWard(e.target.value ? Number(e.target.value) : undefined)} style={inputStyle}>
              <option value="">Seleziona reparto</option>
              {wards.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </label>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Medico attivo senza reparto
            <select value={selectedDoctorForAssignment ?? ''} onChange={(e) => setSelectedDoctorForAssignment(e.target.value ? Number(e.target.value) : undefined)} style={inputStyle}>
              <option value="">{availableDoctors.length ? 'Seleziona medico' : 'Nessun medico disponibile'}</option>
              {availableDoctors.map((d) => <option key={d.id} value={d.id}>{`${getDoctorDisplayName(d)} ${((d as any).licenseNumber ? '— ' + (d as any).licenseNumber : '')}`.trim()}</option>)}
            </select>
          </label>
          <label style={{ display: 'block', marginBottom: 16 }}>
            Ore settimanali
            <input type="number" min={1} max={168} value={hoursPerWeek} onChange={(e) => setHoursPerWeek(Number(e.target.value))} style={inputStyle} />
          </label>
          <button type="button" disabled={isSaving || !selectedWard || wardDoctorLimitReached} onClick={handleAssignDoctorToWard} style={btnStyle('#8292c8')}>
            {isSaving
              ? 'Assegnazione...'
              : wardDoctorLimitReached
                ? 'Limite medici raggiunto'
                : 'Assegna Medico'}
          </button>
        </div>
      </section>

      {/* ── Medici assegnati al reparto selezionato ────────────────────────── */}
      {selectedWard && (
        <section style={{ background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 4px 12px rgba(15,23,42,0.05)', marginBottom: 24 }}>
          <h2 style={{ margin: '0 0 16px', color: '#111827', fontSize: 17 }}>
            Medici assegnati – {wards.find((w) => w.id === selectedWard)?.name}
          </h2>
          {wardDoctors.length > 0 ? (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
                  <th style={{ padding: '10px 8px', textAlign: 'left' }}>Medico</th>
                  <th style={{ padding: '10px 8px', textAlign: 'left' }}>Ore/Settimana</th>
                  <th style={{ padding: '10px 8px', textAlign: 'left' }}>Data assegnazione</th>
                  <th style={{ padding: '10px 8px', textAlign: 'center' }}>Azione</th>
                </tr>
              </thead>
              <tbody>
                {wardDoctors.map((a) => (
                  <tr key={a.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '10px 8px' }}>{a.doctor_name}</td>
                    <td style={{ padding: '10px 8px' }}>{a.hours_per_week}</td>
                    <td style={{ padding: '10px 8px' }}>{new Date(a.assigned_date).toLocaleDateString('it-IT')}</td>
                    <td style={{ padding: '10px 8px', textAlign: 'center' }}>
                      <button
                        onClick={() => handleRemoveDoctorFromWard(a.doctor_id)}
                        disabled={isSaving}
                        style={{ padding: '5px 12px', borderRadius: 6, border: 'none', background: '#ef4444', color: '#fff', cursor: 'pointer', fontSize: 12 }}
                      >
                        Rimuovi
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p style={{ color: '#9ca3af', margin: 0 }}>Nessun medico assegnato a questo reparto.</p>
          )}
        </section>
      )}

      {/* ── Imposta Primario + Guida ───────────────────────────────────────── */}
      <section className="responsive-two-column" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
        <div style={{ background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 4px 12px rgba(15,23,42,0.05)' }}>
          <h2 style={{ margin: '0 0 8px', color: '#111827', fontSize: 17 }}>Imposta Medico Primario</h2>
          <p style={{ margin: '0 0 16px', color: '#6b7280', fontSize: 13 }}>Il medico deve essere già assegnato al reparto.</p>
          <label style={{ display: 'block', marginBottom: 12 }}>
            Reparto
            <select value={selectedWard ?? ''} onChange={(e) => setSelectedWard(e.target.value ? Number(e.target.value) : undefined)} style={inputStyle}>
              <option value="">Seleziona reparto</option>
              {wards.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </label>
          <label style={{ display: 'block', marginBottom: 16 }}>
            Medico primario (tra gli assegnati)
            <select value={selectedHeadDoctor ?? ''} onChange={(e) => setSelectedHeadDoctor(e.target.value ? Number(e.target.value) : undefined)} style={inputStyle}>
              <option value="">Seleziona medico</option>
              {wardDoctors.filter((assignment) => activeDoctorIds.has(assignment.doctor_id)).map((a) => {
                const doctor = doctors.find((d) => d.id === a.doctor_id);
                return <option key={a.doctor_id} value={a.doctor_id}>{doctor ? `${getDoctorDisplayName(doctor)} ${((doctor as any).licenseNumber ? '— ' + (doctor as any).licenseNumber : '')}`.trim() : `${getDoctorDisplayName({ name: a.doctor_name, surname: a.doctor_surname } as any)} ${a.doctor_license ? '— ' + a.doctor_license : ''}`.trim()}</option>;
              })}
            </select>
          </label>
          <button type="button" disabled={isSaving} onClick={handleSetHeadDoctor} style={btnStyle('var(--color-secondary)')}>
            {isSaving ? 'Impostazione...' : 'Imposta come Primario'}
          </button>
        </div>

        <div style={{ background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 4px 12px rgba(15,23,42,0.05)' }}>
          <h2 style={{ margin: '0 0 12px', color: '#111827', fontSize: 17 }}>Guida al Flusso</h2>
          <ol style={{ margin: 0, paddingLeft: 20, color: '#4b5563', lineHeight: 1.9, fontSize: 14 }}>
            <li>Seleziona un reparto nella sezione "Assegna Medico"</li>
            <li>Scegli un medico non ancora assegnato</li>
            <li>Clicca "Assegna Medico" per aggiungerlo al reparto</li>
            <li>Il medico apparirà nella tabella dei medici del reparto</li>
            <li>Vai su "Imposta Medico Primario" e seleziona un medico già assegnato</li>
            <li>Clicca "Imposta come Primario" per confermarlo come capo reparto</li>
          </ol>
        </div>
      </section>

      {/* ── Lista reparti (con colonna stato letti) ───────────────────────── */}
      <div style={{ background: '#fff', borderRadius: 12, padding: 20, boxShadow: '0 4px 12px rgba(15,23,42,0.05)' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 16 }}>
          <h2 style={{ margin: 0, color: '#111827', fontSize: 17 }}>Lista Reparti</h2>
          {wardBedStatus.length > 0 && (
            <span style={{
              fontSize: 11, color: '#6b7280', fontFamily: 'monospace',
              background: '#f3f4f6', padding: '2px 8px', borderRadius: 6,
            }}>
            </span>
          )}
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
              <th style={{ padding: '10px 8px', textAlign: 'left', fontSize: 12, color: '#6b7280', textTransform: 'uppercase' }}>ID</th>
              <th style={{ padding: '10px 8px', textAlign: 'left', fontSize: 12, color: '#6b7280', textTransform: 'uppercase' }}>Reparto</th>
              <th style={{ padding: '10px 8px', textAlign: 'center', fontSize: 12, color: '#6b7280', textTransform: 'uppercase' }}>Capienza</th>
              <th style={{ padding: '10px 8px', textAlign: 'left', fontSize: 12, color: '#6b7280', textTransform: 'uppercase' }}>Primario</th>
              <th style={{ padding: '10px 8px', textAlign: 'left', fontSize: 12, color: '#6b7280', textTransform: 'uppercase' }}>
                Stato Letti {wardBedStatus.length > 0 ? '' : '(non disp.)'}
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={5} style={{ padding: 20, textAlign: 'center', color: '#9ca3af' }}>Caricamento reparti...</td></tr>
            ) : wards.length === 0 ? (
              <tr><td colSpan={5} style={{ padding: 20, textAlign: 'center', color: '#9ca3af' }}>Nessun reparto trovato.</td></tr>
            ) : (
              renderWardRows()
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default WardPage;
