import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getAccessibleModules, getRoleLabel } from '../../config/roleAccess';
import styles from './Sidebar.module.css';

export const Sidebar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const modules = getAccessibleModules(user?.role, user?.isInactiveDoctor);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className={styles.sidebar}>
      <NavLink to="/dashboard" className={styles.brand} aria-label="Vai alla dashboard">
        <span className={styles.brandMark}>H</span>
        <span>
          <strong>HOSPITAL</strong>
          <small>Management</small>
        </span>
      </NavLink>

      <nav aria-label="Navigazione principale">
        <ul className={styles.menu}>
          {!user?.isInactiveDoctor && (
            <li>
              <NavLink to="/dashboard" className={({ isActive }) => (isActive ? styles.active : '')}>
                Dashboard
              </NavLink>
            </li>
          )}
          {modules.map((module) => (
            <li key={module.path}>
              <NavLink to={module.path} className={({ isActive }) => (isActive ? styles.active : '')}>
                {module.name}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className={styles.account}>
        <div className={styles.userName}>{user?.name || 'Utente'}</div>
        <div className={styles.userRole}>{getRoleLabel(user?.role)}</div>
        <button type="button" onClick={handleLogout}>Esci</button>
      </div>
    </aside>
  );
};

export default Sidebar;
