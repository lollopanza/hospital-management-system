import React, { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth';
import reportService, {
  WardOccupancy,
  WardBedStatus,
  ActiveAdmissionByWard,
  AdmissionStatusSummary,
  DoctorAdmissionStat,
  ExamRequestStat,
  PatientDemographic,
  DashboardReport,
} from '../services/report.service';
import { getRoleLabel } from '../config/roleAccess';

// ─── Piccoli componenti helper ────────────────────────────────────────────────

const SectionTitle: React.FC<{ title: string; viewName?: string }> = ({ title }) => (
  <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 16 }}>
    <h2 style={{ margin: 0, color: '#111827', fontSize: 18 }}>{title}</h2>
  </div>
);

const Card: React.FC<{ children: React.ReactNode; span?: number }> = ({ children, span }) => (
  <div
    style={{
      background: '#fff',
      border: '1px solid var(--color-border)',
      borderRadius: 12,
      padding: 22,
      boxShadow: 'var(--shadow-card)',
      gridColumn: span ? `span ${span}` : undefined,
    }}
  >
    {children}
  </div>
);

const EmptyRow: React.FC<{ cols: number; msg?: string }> = ({ cols, msg }) => (
  <tr>
    <td colSpan={cols} style={{ padding: 20, textAlign: 'center', color: '#9ca3af', fontStyle: 'italic' }}>
      {msg ?? 'Nessun dato disponibile.'}
    </td>
  </tr>
);

const Th: React.FC<{ children: React.ReactNode; align?: 'left' | 'right' | 'center' }> = ({ children, align = 'left' }) => (
  <th
    style={{
      padding: '10px 12px',
      textAlign: align,
      fontSize: 12,
      fontWeight: 600,
      color: '#374151',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      borderBottom: '2px solid #e5e7eb',
      whiteSpace: 'nowrap',
    }}
  >
    {children}
  </th>
);

const Td: React.FC<{ children: React.ReactNode; align?: 'left' | 'right' | 'center' }> = ({ children, align = 'left' }) => (
  <td style={{ padding: '10px 12px', textAlign: align, fontSize: 14, color: '#374151', borderBottom: '1px solid #f3f4f6' }}>
    {children}
  </td>
);

const KpiCard: React.FC<{ label: string; value: string | number; sub?: string; color?: string }> = ({
  label,
  value,
  sub,
  color = '#7586c4',
}) => (
  <div
    style={{
      background: '#fff',
      borderRadius: 12,
      padding: '18px 20px',
      boxShadow: 'var(--shadow-card)',
      border: '1px solid var(--color-border)',
      borderTop: `3px solid ${color}`,
    }}
  >
    <div style={{ color: '#6b7280', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 8 }}>{label}</div>
    <div style={{ fontSize: 30, fontWeight: 700, color: '#111827' }}>{value}</div>
    {sub && <div style={{ marginTop: 6, fontSize: 13, color: '#6b7280' }}>{sub}</div>}
  </div>
);

const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const colors: Record<string, { bg: string; text: string }> = {
    active:      { bg: '#d1fae5', text: '#065f46' },
    discharged:  { bg: '#dbeafe', text: '#1e40af' },
    transferred: { bg: '#fef3c7', text: '#92400e' },
    cancelled:   { bg: '#fee2e2', text: '#b91c1c' },
  };
  const c = colors[status] ?? { bg: '#f3f4f6', text: '#374151' };
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 10px',
        borderRadius: 20,
        fontSize: 12,
        fontWeight: 600,
        background: c.bg,
        color: c.text,
      }}
    >
      {status}
    </span>
  );
};

const InterpretationBadge: React.FC<{ rate: number | null }> = ({ rate }) => {
  if (rate === null) return <span style={{ color: '#9ca3af' }}>—</span>;
  const color = rate >= 80 ? '#065f46' : rate >= 50 ? '#92400e' : '#b91c1c';
  return <span style={{ fontWeight: 700, color }}>{rate}%</span>;
};

const ProgressBar: React.FC<{ value: number; max: number; color?: string }> = ({
  value,
  max,
  color = '#7586c4',
}) => {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 8, background: '#e5e7eb', borderRadius: 4, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 4, transition: 'width 0.3s' }} />
      </div>
      <span style={{ fontSize: 12, color: '#6b7280', minWidth: 36 }}>{pct.toFixed(0)}%</span>
    </div>
  );
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Estrae un array da un campo della dashboard che può essere array oppure oggetto wrapper */
function extractArray<T>(source: any, arrayKeys: string[]): T[] {
  if (Array.isArray(source)) return source as T[];
  for (const k of arrayKeys) {
    if (Array.isArray(source?.[k])) return source[k] as T[];
  }
  return [];
}

/** Converte lo stato ammissione nel colore giusto per la progress bar */
function statusColor(status: string): string {
  const m: Record<string, string> = {
    active: '#82aa9a', discharged: '#7586c4', transferred: '#c99a58', cancelled: '#cf747e',
  };
  return m[status] ?? '#6b7280';
}

function isUnder18Range(ageRange?: string): boolean {
  const normalized = String(ageRange ?? '').trim().toLowerCase();
  return (
    normalized.includes('under 18') ||
    normalized.includes('under18') ||
    normalized.includes('<18') ||
    normalized.includes('0-17') ||
    normalized.includes('0-18') ||
    normalized.includes('0-16') ||
    normalized.includes('0-15')
  );
}

function buildDemographicRows(rows: PatientDemographic[]) {
  const normalizedRows = rows.filter((row) => Number(row.count ?? 0) > 0);
  const under18Count = normalizedRows.reduce((sum, row) => {
    if (isUnder18Range(row.age_range)) {
      return sum + Number(row.count ?? 0);
    }
    return sum;
  }, 0);

  const otherRows = normalizedRows.filter((row) => !isUnder18Range(row.age_range));

  if (under18Count > 0) {
    return [{ age_range: 'Under 18', gender: 'Tutti', count: under18Count }, ...otherRows];
  }

  return otherRows;
}

// ─── Componente principale ────────────────────────────────────────────────────

const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const role = user?.role;
  const hasFullReportAccess = role === 'admin' || role === 'director';
  const hasClinicalReportAccess = hasFullReportAccess || role === 'head_doctor';

  // Stato delle viste
  const [dashboard, setDashboard]       = useState<DashboardReport | null>(null);
  const [wardBedStatus, setWardBedStatus] = useState<WardBedStatus[]>([]);

  // Stato UI
  const [isLoading, setIsLoading]   = useState(false);
  const [error, setError]           = useState('');

  // Dati estratti dalla dashboard (con fallback sicuro)
  const wardOccupancy   = extractArray<WardOccupancy>(dashboard?.wardOccupancy, ['wards']);
  const activeAdmissions = extractArray<ActiveAdmissionByWard>(dashboard?.activeAdmissions, ['wards', 'data']);
  const topDoctors      = extractArray<DoctorAdmissionStat>(dashboard?.topDoctors, ['doctors', 'data']);
  const patientDemographics = extractArray<PatientDemographic>(dashboard?.patientDemographics, ['data']);
  const sortedWardOccupancy = [...wardOccupancy].sort((a, b) => Number(b.occupancy_percentage ?? 0) - Number(a.occupancy_percentage ?? 0));
  const sortedWardBedStatus = [...wardBedStatus].sort((a, b) => Number(b.occupied_beds ?? 0) - Number(a.occupied_beds ?? 0));
  const sortedActiveAdmissions = [...activeAdmissions].sort((a, b) => Number(b.active_admissions ?? 0) - Number(a.active_admissions ?? 0));
  const sortedTopDoctors = [...topDoctors].sort((a, b) => Number(b.total_admissions ?? 0) - Number(a.total_admissions ?? 0));
  const demographicRows = buildDemographicRows(patientDemographics);

  // admissionStats può essere array o oggetto con array dentro
  const admissionStatusBreakdown: AdmissionStatusSummary[] = Array.isArray(dashboard?.admissionStats)
    ? dashboard!.admissionStats
    : extractArray<AdmissionStatusSummary>(dashboard?.admissionStats, ['statusBreakdown', 'breakdown', 'data']);

  // examStats analogo
  const examBreakdown: ExamRequestStat[] = Array.isArray(dashboard?.examStats)
    ? dashboard!.examStats
    : extractArray<ExamRequestStat>(dashboard?.examStats, ['examBreakdown', 'breakdown', 'data', 'exams']);
  const sortedExamBreakdown = [...examBreakdown].sort((a, b) => Number(b.total_requests ?? 0) - Number(a.total_requests ?? 0));

  // ─── Caricamento dati ─────────────────────────────────────────────────────

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setError('');
    setDashboard(null);
    setWardBedStatus([]);

    try {
      if (hasFullReportAccess) {
        const dash = await reportService.getDashboard();
        setDashboard(dash);

        try {
          const beds = await reportService.getWardBedStatus();
          setWardBedStatus(beds);
        } catch (_) {
          // Non bloccante: alcuni profili potrebbero non avere accesso a questo dettaglio.
        }
      } else if (hasClinicalReportAccess) {
        const [wardOccupancyResult, activeAdmissionsResult, examStatsResult] = await Promise.allSettled([
          reportService.getWardOccupancy(),
          reportService.getActiveAdmissionsByWard(),
          reportService.getExamRequestStats(),
        ]);

        setDashboard({
          wardOccupancy: wardOccupancyResult.status === 'fulfilled' ? wardOccupancyResult.value : [],
          activeAdmissions: activeAdmissionsResult.status === 'fulfilled' ? activeAdmissionsResult.value : [],
          examStats: examStatsResult.status === 'fulfilled' ? examStatsResult.value : [],
        });

        if ([wardOccupancyResult, activeAdmissionsResult, examStatsResult].some((result) => result.status === 'rejected')) {
          setError('Alcuni report clinici non sono disponibili per questo profilo o per la configurazione attuale.');
        }
      } else {
        const occ = await reportService.getWardOccupancy();
        setDashboard({ wardOccupancy: occ });
      }
    } catch (err) {
      console.error(err);
      setError('Impossibile caricare i report. Verifica i permessi del ruolo e la disponibilità del backend.');
    } finally {
      setIsLoading(false);
    }
  }, [hasFullReportAccess, hasClinicalReportAccess]);

  useEffect(() => { loadReports(); }, [loadReports]);

  // ─── KPI totali ──────────────────────────────────────────────────────────

  const totalAdmissions: number =
    (dashboard?.admissionStats?.totalAdmissions) ??
    admissionStatusBreakdown.reduce((s, r) => s + Number(r.count ?? 0), 0) ?? 0;

  const totalExams: number =
    (dashboard?.examStats?.totalExams) ??
    examBreakdown.reduce((s, r) => s + Number(r.total_requests ?? 0), 0) ?? 0;

  const totalActiveAdmissions: number =
    activeAdmissions.reduce((s, r) => s + Number(r.active_admissions ?? 0), 0);

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div style={{ minHeight: '100vh', padding: '38px 34px', maxWidth: 1280, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h1 style={{ margin: 0, color: '#111827', fontSize: 28, letterSpacing: '-0.02em' }}>Report & Analisi</h1>
          <p style={{ margin: '6px 0 0', color: '#6b7280', fontSize: 14 }}>
            Indicatori aggregati sull'attività ospedaliera
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 13, color: '#6b7280' }}>
            Ruolo: <strong style={{ color: '#374151' }}>{getRoleLabel(user?.role)}</strong>
          </span>
          <button
            onClick={loadReports}
            disabled={isLoading}
            style={{
              padding: '8px 18px', borderRadius: 8, border: '1px solid #d1d5db',
              background: '#fff', cursor: 'pointer', fontSize: 13, color: '#374151',
            }}
          >
            {isLoading ? 'Caricamento...' : '↻ Aggiorna'}
          </button>
        </div>
      </div>

      {/* Banner errore */}
      {error && (
        <div style={{ marginBottom: 20, padding: 14, background: '#fef3c7', color: '#92400e', borderRadius: 10, fontSize: 14 }}>
          ⚠️ {error}
        </div>
      )}

      {isLoading && (
        <div style={{ marginBottom: 20, padding: 14, background: '#eff6ff', color: '#1d4ed8', borderRadius: 10, fontSize: 14 }}>
          Caricamento dati in corso…
        </div>
      )}

      {/* ── KPI SUMMARY ─────────────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 28 }}>
        <KpiCard label="Reparti attivi" value={sortedWardOccupancy.length} sub="Totale reparti" color="#7586c4" />
        {hasFullReportAccess && (
          <KpiCard label="Ricoveri totali" value={totalAdmissions} sub="Tutti gli stati" color="#7c3aed" />
        )}
        {hasClinicalReportAccess && (
          <KpiCard label="Ricoveri attivi" value={totalActiveAdmissions} sub="Pazienti ricoverati ora" color="#059669" />
        )}
        {hasClinicalReportAccess && (
          <KpiCard label="Esami totali" value={totalExams} sub="Tutte le richieste esami" color="#d97706" />
        )}
        {hasFullReportAccess && (
          <KpiCard label="Medici monitorati" value={topDoctors.length} sub="Con statistiche ricoveri" color="#dc2626" />
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* SEZIONE 1 – v_ward_occupancy                                        */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      <Card>
        <SectionTitle title="Occupazione Reparti" viewName="v_ward_occupancy" />
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <Th>Reparto</Th>
                <Th align="right">Letti tot.</Th>
                <Th align="right">Occupati</Th>
                <Th align="right">Disponibili</Th>
                <Th>% Occupazione</Th>
              </tr>
            </thead>
            <tbody>
              {sortedWardOccupancy.length === 0 ? (
                <EmptyRow cols={5} />
              ) : (
                sortedWardOccupancy.map((w) => {
                  const occ = w.occupancy_percentage ?? 0;
                  const barColor = occ >= 90 ? '#ef4444' : occ >= 70 ? '#f59e0b' : '#10b981';
                  return (
                    <tr key={w.id ?? w.name}>
                      <Td><strong>{w.name}</strong></Td>
                      <Td align="right">{w.total_beds ?? '—'}</Td>
                      <Td align="right">{w.occupied_beds ?? '—'}</Td>
                      <Td align="right">{w.available_beds ?? '—'}</Td>
                      <Td>
                        <ProgressBar value={occ} max={100} color={barColor} />
                      </Td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div style={{ height: 20 }} />

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* SEZIONE 2 – v_ward_bed_status                                       */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {hasFullReportAccess && (
        <Card>
        <SectionTitle title="Stato Letti per Reparto" />
        {sortedWardBedStatus.length === 0 ? (
          <p style={{ color: '#9ca3af', margin: 0, fontStyle: 'italic' }}>
            Dati non disponibili (endpoint <code>/api/reports/ward-bed-status</code> non raggiunto).
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <Th>Reparto</Th>
                  <Th align="right">Totale</Th>
                  <Th align="right">Disponibili</Th>
                  <Th align="right">Occupati</Th>
                  <Th align="right">Manutenzione</Th>
                </tr>
              </thead>
              <tbody>
                {sortedWardBedStatus.map((w) => (
                  <tr key={w.ward_id ?? w.ward_name}>
                    <Td><strong>{w.ward_name}</strong></Td>
                    <Td align="right">{w.total_beds}</Td>
                    <Td align="right">
                      <span style={{ color: '#059669', fontWeight: 600 }}>{w.available_beds}</span>
                    </Td>
                    <Td align="right">
                      <span style={{ color: '#dc2626', fontWeight: 600 }}>{w.occupied_beds}</span>
                    </Td>
                    <Td align="right">
                      <span style={{ color: '#d97706', fontWeight: 600 }}>{w.maintenance_beds}</span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        </Card>
      )}

      {hasFullReportAccess && <div style={{ height: 20 }} />}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* SEZIONE 3 – v_active_admissions_by_ward                             */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {hasClinicalReportAccess && (
        <Card>
          <SectionTitle title="Ricoveri Attivi per Reparto" viewName="v_active_admissions_by_ward" />
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <Th>Reparto</Th>
                  <Th align="right">Ricoveri attivi</Th>
                  <Th>Pazienti</Th>
                </tr>
              </thead>
              <tbody>
                {sortedActiveAdmissions.length === 0 ? (
                  <EmptyRow cols={3} />
                ) : (
                  sortedActiveAdmissions.map((row) => (
                    <tr key={row.ward_id ?? row.ward_name}>
                      <Td><strong>{row.ward_name}</strong></Td>
                      <Td align="right">
                        <span
                          style={{
                            display: 'inline-block',
                            minWidth: 28,
                            textAlign: 'center',
                            fontWeight: 700,
                            background: Number(row.active_admissions) > 0 ? '#dbeafe' : '#f3f4f6',
                            color:      Number(row.active_admissions) > 0 ? '#1e40af' : '#9ca3af',
                            borderRadius: 20,
                            padding: '2px 10px',
                          }}
                        >
                          {row.active_admissions}
                        </span>
                      </Td>
                      <Td style={{ color: '#6b7280', fontSize: 13 } as React.CSSProperties}>
                        {row.patient_names || '—'}
                      </Td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {hasClinicalReportAccess && <div style={{ height: 20 }} />}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* SEZIONE 4 – v_admission_status_summary                              */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {hasFullReportAccess && (
        <Card>
          <SectionTitle title="Riepilogo Stato Ricoveri" viewName="v_admission_status_summary" />
          {admissionStatusBreakdown.length === 0 ? (
            <p style={{ color: '#9ca3af', margin: 0, fontStyle: 'italic' }}>
              Dati riepilogo non disponibili nella risposta del dashboard.
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
              {admissionStatusBreakdown.map((row) => (
                <div
                  key={row.status}
                  style={{
                    padding: '16px 20px',
                    borderRadius: 10,
                    background: '#f9fafb',
                    border: `2px solid ${statusColor(row.status)}22`,
                  }}
                >
                  <StatusBadge status={row.status} />
                  <div style={{ marginTop: 12, fontSize: 28, fontWeight: 700, color: '#111827' }}>{row.count}</div>
                  <div style={{ marginTop: 4, fontSize: 13, color: '#6b7280' }}>{Number(row.percentage ?? 0).toFixed(1)}%</div>
                  <div style={{ marginTop: 8 }}>
                    <ProgressBar value={Number(row.percentage ?? 0)} max={100} color={statusColor(row.status)} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {hasFullReportAccess && <div style={{ height: 20 }} />}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* SEZIONE 5 – v_doctor_admission_stats                                */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {hasFullReportAccess && (
        <Card>
          <SectionTitle title="Statistiche Ricoveri per Medico" viewName="v_doctor_admission_stats" />
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <Th>Medico</Th>
                  <Th align="right">Ricoveri tot.</Th>
                  <Th align="right">Pazienti unici</Th>
                  <Th align="right">Ricoveri attivi</Th>
                  <Th align="right">Durata media (gg)</Th>
                </tr>
              </thead>
              <tbody>
                {sortedTopDoctors.length === 0 ? (
                  <EmptyRow cols={5} />
                ) : (
                  sortedTopDoctors.map((d) => {
                    const doctorName = (d as any).doctorName ?? (d as any).name ?? d.doctor_name ?? '—';
                    return (
                      <tr key={d.doctor_id ?? doctorName}>
                        <Td><strong>{doctorName}</strong></Td>
                        <Td align="right">{d.total_admissions ?? (d as any).admissions ?? '—'}</Td>
                        <Td align="right">{d.unique_patients ?? '—'}</Td>
                        <Td align="right">
                          <span
                            style={{
                              display: 'inline-block',
                              minWidth: 24,
                              textAlign: 'center',
                              fontWeight: 700,
                              color: '#059669',
                              background: '#d1fae5',
                              borderRadius: 20,
                              padding: '1px 8px',
                              fontSize: 12,
                            }}
                          >
                            {d.active_admissions ?? '—'}
                          </span>
                        </Td>
                        <Td align="right">
                          {d.avg_length_of_stay_days !== null && d.avg_length_of_stay_days !== undefined
                            ? Number(d.avg_length_of_stay_days).toFixed(1)
                            : '—'}
                        </Td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {hasFullReportAccess && <div style={{ height: 20 }} />}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* SEZIONE 6 – v_exam_request_stats                                    */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {hasClinicalReportAccess && (
        <Card>
          <SectionTitle title="Statistiche Richieste Esami" viewName="v_exam_request_stats" />
          {examBreakdown.length === 0 ? (
            <p style={{ color: '#9ca3af', margin: 0, fontStyle: 'italic' }}>
              Dati esami non disponibili nella risposta del dashboard.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <Th>Tipo Esame</Th>
                    <Th align="right">Richieste tot.</Th>
                    <Th align="right">Completate</Th>
                    <Th align="right">In attesa</Th>
                    <Th align="right">% Completamento</Th>
                    <Th align="right">Durata media (min)</Th>
                  </tr>
                </thead>
                <tbody>
                  {sortedExamBreakdown.map((e) => (
                    <tr key={e.exam_type_id ?? e.exam_type_name}>
                      <Td><strong>{e.exam_type_name}</strong></Td>
                      <Td align="right">{e.total_requests}</Td>
                      <Td align="right">
                        <span style={{ color: '#059669', fontWeight: 600 }}>{e.completed_requests}</span>
                      </Td>
                      <Td align="right">
                        <span style={{ color: '#d97706', fontWeight: 600 }}>{e.pending_requests}</span>
                      </Td>
                      <Td align="right">
                        <InterpretationBadge rate={e.completion_rate !== null ? Number(e.completion_rate) : null} />
                      </Td>
                      <Td align="right">
                        {e.avg_execution_time !== null && e.avg_execution_time !== undefined
                          ? Number(e.avg_execution_time).toFixed(0)
                          : '—'}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {hasClinicalReportAccess && <div style={{ height: 20 }} />}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* SEZIONE 7 – v_patient_demographics                                  */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {hasFullReportAccess && (
        <Card>
          <SectionTitle title="Dati Demografici Pazienti" viewName="v_patient_demographics" />
          {demographicRows.length === 0 ? (
            <p style={{ color: '#9ca3af', margin: 0, fontStyle: 'italic' }}>
              Dati demografici non disponibili nella risposta del dashboard.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <Th>Fascia d'età</Th>
                    <Th>Genere</Th>
                    <Th align="right">N° pazienti</Th>
                    <Th>Distribuzione</Th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const total = demographicRows.reduce((s, r) => s + Number(r.count ?? 0), 0);
                    return demographicRows.map((row, i) => (
                      <tr key={`${row.age_range}-${row.gender}-${i}`}>
                        <Td>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '2px 10px',
                              borderRadius: 20,
                              background: '#ede9fe',
                              color: '#5b21b6',
                              fontWeight: 600,
                              fontSize: 12,
                            }}
                          >
                            {row.age_range}
                          </span>
                        </Td>
                        <Td>{row.gender === 'M' ? '♂ Maschio' : row.gender === 'F' ? '♀ Femmina' : row.gender}</Td>
                        <Td align="right"><strong>{row.count}</strong></Td>
                        <Td>
                          <ProgressBar value={Number(row.count)} max={total} color="#7c3aed" />
                        </Td>
                      </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <div style={{ height: 20 }} />

    </div>
  );
};

export default ReportsPage;
