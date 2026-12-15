import React from 'react';
import Sidebar from './Sidebar';
import styles from './AppShell.module.css';

interface AppShellProps {
  children: React.ReactNode;
}

const AppShell: React.FC<AppShellProps> = ({ children }) => (
  <div className={styles.shell}>
    <Sidebar />
    <main className={styles.content}>{children}</main>
  </div>
);

export default AppShell;
