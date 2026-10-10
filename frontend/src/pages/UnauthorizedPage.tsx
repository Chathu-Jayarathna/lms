import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ShieldAlert, ArrowLeft, LayoutDashboard, LogIn } from 'lucide-react';

export const UnauthorizedPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const handleDashboardRedirect = () => {
    if (!user) {
      navigate('/login');
      return;
    }
    switch (user.role) {
      case 'ADMIN':
        navigate('/admin/dashboard');
        break;
      case 'INSTRUCTOR':
        navigate('/instructor/dashboard');
        break;
      case 'STUDENT':
      default:
        navigate('/student/dashboard');
        break;
    }
  };

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
        <ShieldAlert className="w-8 h-8" aria-hidden="true" />
      </div>

      <span className="text-sm font-bold text-rose-600 uppercase tracking-widest">
        403 Access Denied
      </span>
      <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-2 mb-3">
        Insufficient Permissions
      </h1>
      <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed mb-4">
        You do not have the required role privileges to access this area.
        Backend authorization policies strictly enforce role boundaries across Student, Trainer, and Admin domains.
      </p>

      {isAuthenticated && user && (
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs mb-8">
          <span className="text-slate-500">Current Role:</span>
          <Badge variant="default" size="sm">{user.role}</Badge>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button
          variant="outline"
          size="sm"
          icon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate(-1)}
        >
          Go Back
        </Button>

        {isAuthenticated ? (
          <Button
            variant="primary"
            size="sm"
            icon={<LayoutDashboard className="w-4 h-4" />}
            onClick={handleDashboardRedirect}
          >
            Go to Your Dashboard
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            icon={<LogIn className="w-4 h-4" />}
            onClick={() => navigate('/login')}
          >
            Sign In with Another Account
          </Button>
        )}
      </div>
    </div>
  );
};
