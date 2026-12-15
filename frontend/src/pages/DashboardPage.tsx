import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  getAccessibleModules,
  getRoleLabel,
  normalizeRole,
  ROLE_DASHBOARD_COPY
} from '../config/roleAccess';

const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const normalizedRole = normalizeRole(user?.role);
  const roleCopy = normalizedRole ? ROLE_DASHBOARD_COPY[normalizedRole] : undefined;
  const modules = getAccessibleModules(user?.role, user?.isInactiveDoctor);
  const operationalModules = modules.filter((module) => module.path !== '/change-password');
  const quickModules = operationalModules.slice(0, 6);

  if (user?.isInactiveDoctor) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', padding: 24 }}>
        <section style={{ maxWidth: 620, padding: 36, textAlign: 'center', background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, boxShadow: 'var(--shadow-card)' }}>
          <h1 style={{ margin: '0 0 12px', color: '#991b1b', fontSize: 26 }}>
            La tua posizione è stata disattivata.
          </h1>
          <p style={{ margin: '0 0 24px', color: '#4b5563' }}>
            Puoi consultare i pazienti assegnati e completare ricoveri, visite ed esami già aperti prima della disattivazione.
          </p>
          <button type="button" onClick={() => navigate('/patients')} style={{ padding: '11px 18px', border: 0, borderRadius: 8, background: 'var(--color-primary)', color: '#fff', cursor: 'pointer', fontWeight: 700 }}>
            Visualizza i pazienti assegnati
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <style>{`
        .dashboard-page {
          width: 100%;
          max-width: 1280px;
          min-height: 100vh;
          margin: 0 auto;
          padding: 38px 34px;
        }
        .dashboard-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 24px;
          margin-bottom: 26px;
        }
        .dashboard-heading h1 {
          margin: 0;
          color: #171e2f;
          font-size: 28px;
          font-weight: 800;
          letter-spacing: -0.025em;
        }
        .dashboard-heading p {
          max-width: 720px;
          margin: 6px 0 0;
          color: var(--color-text-muted);
          font-size: 14px;
        }
        .role-chip {
          flex: 0 0 auto;
          padding: 9px 14px;
          border: 1px solid #d8def1;
          border-radius: 9px;
          background: var(--color-primary-soft);
          color: var(--color-primary-hover);
          font-size: 13px;
          font-weight: 700;
        }
        .dashboard-kpis {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 22px;
        }
        .dashboard-kpi,
        .dashboard-panel {
          border: 1px solid var(--color-border);
          border-radius: 12px;
          background: var(--color-surface);
          box-shadow: var(--shadow-card);
        }
        .dashboard-kpi {
          padding: 18px 20px;
        }
        .dashboard-kpi span {
          display: block;
          margin-bottom: 9px;
          color: var(--color-text-muted);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.07em;
          text-transform: uppercase;
        }
        .dashboard-kpi strong {
          display: block;
          overflow: hidden;
          color: #171e2f;
          font-size: 20px;
          line-height: 1.25;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .dashboard-kpi small {
          display: block;
          margin-top: 4px;
          color: var(--color-text-muted);
          font-size: 12px;
        }
        .dashboard-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.55fr) minmax(280px, 0.75fr);
          gap: 22px;
        }
        .dashboard-panel {
          padding: 23px;
        }
        .panel-heading {
          margin-bottom: 18px;
        }
        .panel-heading h2 {
          margin: 0;
          color: #171e2f;
          font-size: 18px;
        }
        .panel-heading p {
          margin: 5px 0 0;
          color: var(--color-text-muted);
          font-size: 13px;
        }
        .quick-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }
        .quick-link {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          min-height: 68px;
          padding: 14px 15px;
          border: 1px solid var(--color-border);
          border-radius: 9px;
          background: #fafbfe;
          color: inherit;
          cursor: pointer;
          text-align: left;
        }
        .quick-link:hover {
          border-color: #bcc6e6;
          background: var(--color-primary-soft);
          box-shadow: none;
        }
        .quick-link strong {
          display: block;
          color: #222a3b;
          font-size: 14px;
        }
        .quick-link small {
          display: block;
          margin-top: 3px;
          overflow: hidden;
          color: var(--color-text-muted);
          font-size: 11px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .quick-arrow {
          color: var(--color-primary);
          font-size: 19px;
          font-weight: 500;
        }
        .account-list {
          margin: 0;
        }
        .account-row {
          padding: 13px 0;
          border-bottom: 1px solid #e8ebf2;
        }
        .account-row:first-child {
          padding-top: 0;
        }
        .account-row:last-child {
          border-bottom: 0;
        }
        .account-row dt {
          margin-bottom: 3px;
          color: var(--color-text-muted);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }
        .account-row dd {
          margin: 0;
          overflow-wrap: anywhere;
          color: #222a3b;
          font-size: 14px;
          font-weight: 600;
        }
        .password-link {
          width: 100%;
          margin-top: 18px;
          padding: 10px 14px;
          border: 1px solid #c9d1e9;
          border-radius: 8px;
          background: #fff;
          color: var(--color-primary-hover);
          cursor: pointer;
          font-weight: 700;
        }
        .password-link:hover {
          background: var(--color-primary-soft);
          box-shadow: none;
        }
        @media (max-width: 980px) {
          .dashboard-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 700px) {
          .dashboard-page {
            min-height: auto;
            padding: 26px 18px;
          }
          .dashboard-heading {
            display: block;
          }
          .role-chip {
            display: inline-block;
            margin-top: 14px;
          }
          .dashboard-kpis {
            grid-template-columns: 1fr;
          }
          .quick-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <header className="dashboard-heading">
        <div>
          <h1>{roleCopy?.title || 'Dashboard'}</h1>
          <p>
            Bentornato, {user?.name || 'utente'}. {roleCopy?.subtitle || 'Consulta le attività disponibili per il tuo ruolo.'}
          </p>
        </div>
        <div className="role-chip">{getRoleLabel(user?.role)}</div>
      </header>

      <section className="dashboard-kpis" aria-label="Riepilogo account">
        <article className="dashboard-kpi">
          <span>Profilo</span>
          <strong>{user?.name || 'Utente'}</strong>
          <small>{user?.email || 'Email non disponibile'}</small>
        </article>
        <article className="dashboard-kpi">
          <span>Ruolo</span>
          <strong>{getRoleLabel(user?.role)}</strong>
          <small>Profilo attualmente attivo</small>
        </article>
        <article className="dashboard-kpi">
          <span>Aree disponibili</span>
          <strong>{operationalModules.length}</strong>
          <small>Moduli abilitati per il tuo ruolo</small>
        </article>
      </section>

      <div className="dashboard-grid">
        <section className="dashboard-panel">
          <div className="panel-heading">
            <h2>Accessi rapidi</h2>
            <p>Le aree operative più utili per il tuo profilo.</p>
          </div>
          <div className="quick-grid">
            {quickModules.map((module) => (
              <button
                key={module.path}
                type="button"
                className="quick-link"
                onClick={() => navigate(module.path)}
              >
                <span>
                  <strong>{module.name}</strong>
                  <small>{module.description}</small>
                </span>
                <span className="quick-arrow" aria-hidden="true">→</span>
              </button>
            ))}
          </div>
        </section>

        <aside className="dashboard-panel">
          <div className="panel-heading">
            <h2>Account</h2>
            <p>Informazioni essenziali e sicurezza.</p>
          </div>
          <dl className="account-list">
            <div className="account-row">
              <dt>Nome</dt>
              <dd>{user?.name || 'Non disponibile'}</dd>
            </div>
            <div className="account-row">
              <dt>Email</dt>
              <dd>{user?.email || 'Non disponibile'}</dd>
            </div>
            <div className="account-row">
              <dt>Autorizzazioni</dt>
              <dd>{roleCopy?.focus || `${operationalModules.length} moduli disponibili`}</dd>
            </div>
          </dl>
          <button type="button" className="password-link" onClick={() => navigate('/change-password')}>
            Modifica password
          </button>
        </aside>
      </div>
    </div>
  );
};

export default DashboardPage;
