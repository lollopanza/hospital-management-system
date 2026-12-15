import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import SignUpPage from './pages/SignUpPage';
import DashboardPage from './pages/DashboardPage';
import PatientPage from './pages/PatientPage';
import AdmissionPage from './pages/AdmissionPage';
import DoctorPage from './pages/DoctorPage';
import WardPage from './pages/WardPage';
import VisitsPage from './pages/VisitsPage';
import ExamsPage from './pages/ExamsPage';
import ReportsPage from './pages/ReportsPage';
import ChangePasswordPage from './pages/ChangePasswordPage';
import { getAllowedRolesForPath } from './config/roleAccess';

/**
 * Main App Component
 * - Sets up React Router
 * - Provides AuthContext to all components
 * - Defines public and protected routes
 */
function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignUpPage />} />

          {/* Protected Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute requiredRoles={getAllowedRolesForPath('/dashboard')}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/patients"
            element={
              <ProtectedRoute requiredRoles={getAllowedRolesForPath('/patients')}>
                <PatientPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admissions"
            element={
              <ProtectedRoute requiredRoles={getAllowedRolesForPath('/admissions')}>
                <AdmissionPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/doctors"
            element={
              <ProtectedRoute requiredRoles={getAllowedRolesForPath('/doctors')}>
                <DoctorPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/wards"
            element={
              <ProtectedRoute requiredRoles={getAllowedRolesForPath('/wards')}>
                <WardPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/visits"
            element={
              <ProtectedRoute requiredRoles={getAllowedRolesForPath('/visits')}>
                <VisitsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/exams"
            element={
              <ProtectedRoute requiredRoles={getAllowedRolesForPath('/exams')}>
                <ExamsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/reports"
            element={
              <ProtectedRoute requiredRoles={getAllowedRolesForPath('/reports')}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/change-password"
            element={
              <ProtectedRoute requiredRoles={getAllowedRolesForPath('/change-password')}>
                <ChangePasswordPage />
              </ProtectedRoute>
            }
          />

          {/* Default redirect */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
