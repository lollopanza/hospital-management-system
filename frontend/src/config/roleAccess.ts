export type UserRole = 'admin' | 'director' | 'head_doctor' | 'doctor' | 'nurse' | 'receptionist';

export interface RoleModule {
  name: string;
  icon: string;
  description: string;
  path: string;
  roles: UserRole[];
}

export const ALL_ROLES: UserRole[] = [
  'admin',
  'director',
  'head_doctor',
  'doctor',
  'nurse',
  'receptionist'
];

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Amministratore',
  director: 'Direttore sanitario',
  head_doctor: 'Primario',
  doctor: 'Medico',
  nurse: 'Infermiere',
  receptionist: 'Receptionist'
};

export const ROLE_DASHBOARD_COPY: Record<UserRole, { title: string; subtitle: string; focus: string }> = {
  admin: {
    title: 'Pannello amministratore',
    subtitle: 'Hai accesso completo alla gestione operativa del sistema ospedaliero.',
    focus: 'Gestione completa di pazienti, personale, reparti, ricoveri, esami e report.'
  },
  director: {
    title: 'Pannello direzione sanitaria',
    subtitle: 'Visualizza dati direzionali, report e stato dei reparti.',
    focus: 'Focus su report, reparti e personale medico.'
  },
  head_doctor: {
    title: 'Pannello primario',
    subtitle: 'Coordina reparto, ricoveri, visite, esami e attività cliniche.',
    focus: 'Focus su pazienti, ricoveri, reparto, esami e report clinici.'
  },
  doctor: {
    title: 'Pannello medico',
    subtitle: 'Accedi alle attività cliniche legate a pazienti, visite, ricoveri ed esami.',
    focus: 'Focus su cura del paziente, visite, esami e ricoveri.'
  },
  nurse: {
    title: 'Pannello infermieristico',
    subtitle: 'Consulta le informazioni operative necessarie all’assistenza quotidiana.',
    focus: 'Accesso limitato a pazienti, ricoveri, visite ed esami.'
  },
  receptionist: {
    title: 'Pannello accettazione',
    subtitle: 'Gestisci anagrafiche, appuntamenti e flussi di ingresso dei pazienti.',
    focus: 'Focus su pazienti, visite ed esami consultabili.'
  }
};

export const MODULES: RoleModule[] = [
  {
    name: 'Pazienti',
    icon: '👥',
    description: 'Gestisci e consulta le cartelle dei pazienti',
    path: '/patients',
    roles: ['admin', 'head_doctor', 'doctor', 'nurse', 'receptionist']
  },
  {
    name: 'Medici',
    icon: '👨‍⚕️',
    description: 'Visualizza e gestisci il personale medico',
    path: '/doctors',
    roles: ['admin', 'director', 'head_doctor']
  },
  {
    name: 'Reparti',
    icon: '🏥',
    description: 'Monitora reparti, letti e assegnazioni',
    path: '/wards',
    roles: ['admin', 'director', 'head_doctor']
  },
  {
    name: 'Ricoveri',
    icon: '📋',
    description: 'Gestisci e consulta il flusso dei ricoveri',
    path: '/admissions',
    roles: ['admin', 'head_doctor', 'doctor', 'nurse']
  },
  {
    name: 'Visite',
    icon: '📅',
    description: 'Pianifica e consulta le visite',
    path: '/visits',
    roles: ['admin', 'head_doctor', 'doctor', 'nurse', 'receptionist']
  },
  {
    name: 'Esami',
    icon: '🔬',
    description: 'Gestisci richieste e risultati degli esami',
    path: '/exams',
    roles: ['admin', 'director', 'head_doctor', 'doctor', 'nurse', 'receptionist']
  },
  {
    name: 'Report',
    icon: '📊',
    description: 'Consulta report e indicatori ospedalieri',
    path: '/reports',
    roles: ['admin', 'director', 'head_doctor']
  },
  {
    name: 'Modifica password',
    icon: '🔐',
    description: 'Aggiorna la password del tuo account',
    path: '/change-password',
    roles: ALL_ROLES
  }
];

export const normalizeRole = (role?: string | null): UserRole | undefined => {
  if (!role) return undefined;
  const normalized = role.toLowerCase() as UserRole;
  return ALL_ROLES.includes(normalized) ? normalized : undefined;
};

export const getRoleLabel = (role?: string | null): string => {
  const normalizedRole = normalizeRole(role);
  return normalizedRole ? ROLE_LABELS[normalizedRole] : 'N/A';
};

export const getAccessibleModules = (role?: string | null, isInactiveDoctor = false): RoleModule[] => {
  const normalizedRole = normalizeRole(role);
  if (!normalizedRole) return [];
  if (isInactiveDoctor) {
    const allowedPaths = new Set(['/patients', '/admissions', '/visits', '/exams']);
    return MODULES.filter((module) => allowedPaths.has(module.path));
  }
  return MODULES.filter((module) => module.roles.includes(normalizedRole));
};

export const getAllowedRolesForPath = (path: string): UserRole[] => {
  if (path === '/dashboard') return ALL_ROLES;
  const module = MODULES.find((item) => item.path === path);
  return module?.roles ?? [];
};

export const canAccessPath = (role: string | null | undefined, path: string): boolean => {
  const normalizedRole = normalizeRole(role);
  if (!normalizedRole) return false;
  return getAllowedRolesForPath(path).includes(normalizedRole);
};
