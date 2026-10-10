import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Home, ArrowLeft, FileQuestion } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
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
      <div className="w-16 h-16 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mb-4">
        <FileQuestion className="w-8 h-8" aria-hidden="true" />
      </div>

      <span className="text-sm font-bold text-sky-600 uppercase tracking-widest">
        404 Error
      </span>
      <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-2 mb-3">
        Page Not Found
      </h1>
      <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed mb-8">
        The requested resource could not be located on the Thakral Global Learning platform.
        Please check the URL or return to your designated learning portal.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button
          variant="outline"
          size="sm"
          icon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate(-1)}
        >
          Go Back
        </Button>

        <Button
          variant="primary"
          size="sm"
          icon={<Home className="w-4 h-4" />}
          onClick={() => (isAuthenticated ? handleDashboardRedirect() : navigate('/'))}
        >
          {isAuthenticated ? 'Go to Dashboard' : 'Return Home'}
        </Button>
      </div>
    </div>
  );
};
