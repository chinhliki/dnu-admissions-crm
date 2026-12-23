import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ApplicantsPage from './pages/ApplicantsPage';
import ApplicantDetailPage from './pages/ApplicantDetailPage';
import DuplicatesPage from './pages/DuplicatesPage';
import AssignmentsPage from './pages/AssignmentsPage';
import AdminPage from './pages/AdminPage';
import AiAssistantPage from './pages/AiAssistantPage';
import { ALL_MANAGER_ROLES, REVIEW_ALLOWED_ROLES } from './utils/labels';

function PrivateRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-400 bg-[#f5f6f8]">
        Đang tải...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <PrivateRoute>
                <Layout />
              </PrivateRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="applicants" element={<ApplicantsPage />} />
            <Route path="applicants/:id" element={<ApplicantDetailPage />} />
            <Route path="ai-assistant" element={<AiAssistantPage />} />
            <Route
              path="duplicates"
              element={
                <PrivateRoute roles={REVIEW_ALLOWED_ROLES}>
                  <DuplicatesPage />
                </PrivateRoute>
              }
            />
            <Route
              path="assignments"
              element={
                <PrivateRoute roles={ALL_MANAGER_ROLES}>
                  <AssignmentsPage />
                </PrivateRoute>
              }
            />
            <Route
              path="admin"
              element={
                <PrivateRoute roles={ALL_MANAGER_ROLES}>
                  <AdminPage />
                </PrivateRoute>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
