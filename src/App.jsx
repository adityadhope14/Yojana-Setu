import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import RoleLoginForm from './components/RoleLoginForm.jsx';
import HomePage from './pages/HomePage.jsx';
import SchemesPage from './pages/SchemesPage.jsx';
import SchemeDetailPage from './pages/SchemeDetailPage.jsx';
import EligibilityPage from './pages/EligibilityPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import ApplicationsPage from './pages/ApplicationsPage.jsx';
import ApplicationDetailPage from './pages/ApplicationDetailPage.jsx';
import AboutPage from './pages/AboutPage.jsx';
import PrivacyPage from './pages/PrivacyPage.jsx';
import HelpCentrePage from './pages/HelpCentrePage.jsx';
import AdminOverviewPage from './pages/admin/AdminOverviewPage.jsx';
import AdminSchemesPage from './pages/admin/AdminSchemesPage.jsx';
import AdminSchemeFormPage from './pages/admin/AdminSchemeFormPage.jsx';
import AdminApplicationsPage from './pages/admin/AdminApplicationsPage.jsx';
import AdminUsersPage from './pages/admin/AdminUsersPage.jsx';
import AdminIssuesPage from './pages/admin/AdminIssuesPage.jsx';

export default function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<HomePage />} />
      <Route path="/schemes" element={<SchemesPage />} />
      <Route path="/schemes/:idOrSlug" element={<SchemeDetailPage />} />
      <Route path="/eligibility" element={<EligibilityPage />} />
      <Route path="/help" element={<HelpCentrePage />} />
      <Route path="/practice" element={<Navigate to="/schemes?method=INTERNAL" replace />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />

      {/* Role-separated auth routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/citizen/login" element={<RoleLoginForm portal="CITIZEN" />} />
      <Route path="/admin/login" element={<RoleLoginForm portal="ADMIN" />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Citizen routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute role="CITIZEN">
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute role="CITIZEN">
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/applications"
        element={
          <ProtectedRoute role="CITIZEN">
            <ApplicationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/applications/:id"
        element={
          <ProtectedRoute>
            <ApplicationDetailPage />
          </ProtectedRoute>
        }
      />

      {/* Admin routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute role="ADMIN">
            <AdminOverviewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/schemes"
        element={
          <ProtectedRoute role="ADMIN">
            <AdminSchemesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/schemes/new"
        element={
          <ProtectedRoute role="ADMIN">
            <AdminSchemeFormPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/schemes/:id/edit"
        element={
          <ProtectedRoute role="ADMIN">
            <AdminSchemeFormPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/applications"
        element={
          <ProtectedRoute role="ADMIN">
            <AdminApplicationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/users"
        element={
          <ProtectedRoute role="ADMIN">
            <AdminUsersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/issues"
        element={
          <ProtectedRoute role="ADMIN">
            <AdminIssuesPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
