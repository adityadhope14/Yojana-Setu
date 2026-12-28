import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function ProtectedRoute({ children, role }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-navy" />
        <span className="text-sm font-medium">Checking session...</span>
      </div>
    );
  }

  if (!user) {
    const loginPath = role === 'ADMIN' ? '/admin/login' : '/citizen/login';
    return <Navigate to={loginPath} state={{ from: location.pathname + location.search }} replace />;
  }

  if (role && user.role !== role) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />;
  }

  return children;
}
