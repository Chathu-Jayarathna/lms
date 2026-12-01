import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardFooter } from '../components/ui/Card';
import { Alert } from '../components/ui/Alert';
import { LogIn, Mail, Lock, ShieldCheck, GraduationCap, BookOpen, ArrowRight } from 'lucide-react';
import { ApiClientError } from '../types/api';

export const LoginPage: React.FC = () => {
  const { login, user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedPortal, setSelectedPortal] = useState<'STUDENT' | 'INSTRUCTOR' | 'ADMIN'>('STUDENT');

  const fromLocation = (location.state as any)?.from?.pathname;

  const handleSelectPortal = (portal: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN') => {
    setSelectedPortal(portal);
    setError(null);
    if (portal === 'STUDENT' && isAuthenticated && user?.role === 'STUDENT') {
      navigate('/student/dashboard');
    } else if (portal === 'INSTRUCTOR' && isAuthenticated && (user?.role === 'INSTRUCTOR' || user?.role === 'ADMIN')) {
      navigate('/instructor/dashboard');
    } else if (portal === 'ADMIN' && isAuthenticated && user?.role === 'ADMIN') {
      navigate('/admin/dashboard');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Please provide both your email address and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const loggedInUser = await login(cleanEmail, password);
      // Determine redirection path safely without hitting 404 routes
      const rawFrom = fromLocation;
      const isSafeRedirect =
        rawFrom &&
        typeof rawFrom === 'string' &&
        !['/login', '/register', '/unauthorized', '/404'].includes(rawFrom);

      const isRoleCompatibleRedirect = (path: string, role: string): boolean => {
        if (role === 'ADMIN') {
          // On fresh login as Admin, avoid dropping the admin into leftover Instructor/Student subpaths
          return path.startsWith('/admin');
        }
        if (role === 'INSTRUCTOR') {
          return path.startsWith('/instructor');
        }
        return (
          path.startsWith('/student') ||
          ['/student-portal', '/portal', '/portal/student', '/student-dashboard'].includes(path)
        );
      };

      if (isSafeRedirect && isRoleCompatibleRedirect(rawFrom, loggedInUser.role)) {
        if (
          [
            '/student-portal',
            '/student/portal',
            '/portal',
            '/portal/student',
            '/student-dashboard',
            '/student',
          ].includes(rawFrom)
        ) {
          navigate('/student/dashboard', { replace: true });
        } else {
          navigate(rawFrom, { replace: true });
        }
      } else if (loggedInUser.role === 'ADMIN') {
        navigate('/admin/dashboard', { replace: true });
      } else if (loggedInUser.role === 'INSTRUCTOR') {
        navigate('/instructor/dashboard', { replace: true });
      } else {
        navigate('/student/dashboard', { replace: true });
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to sign in. Please check your credentials.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6">
        {/* Header Branding */}
        <div className="text-center">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-sky-600 flex items-center justify-center text-white font-extrabold text-2xl shadow-md mb-3">
            TGL
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Sign In to Your Learning Account
          </h2>
          <p className="mt-1 text-xs text-slate-500 font-medium">
            Thakral Global Learning • Employability Skills Development
          </p>
        </div>

        {/* Login Card */}
        <Card>
          <CardContent>
            {/* Dedicated Portal Selector Tabs */}
            <div className="flex rounded-xl bg-slate-100 p-1 mb-5" role="tablist" aria-label="Portal Selection">
              <button
                type="button"
                role="tab"
                aria-selected={selectedPortal === 'STUDENT'}
                onClick={() => handleSelectPortal('STUDENT')}
                data-testid="student-portal-tab"
                className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1.5 ${
                  selectedPortal === 'STUDENT'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Student Portal</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={selectedPortal === 'INSTRUCTOR'}
                onClick={() => handleSelectPortal('INSTRUCTOR')}
                data-testid="instructor-portal-tab"
                className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1.5 ${
                  selectedPortal === 'INSTRUCTOR'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Instructor</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={selectedPortal === 'ADMIN'}
                onClick={() => handleSelectPortal('ADMIN')}
                data-testid="admin-portal-tab"
                className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1.5 ${
                  selectedPortal === 'ADMIN'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin</span>
              </button>
            </div>

            {/* If user is already authenticated as a student, offer quick entry to Student Portal */}
            {isAuthenticated && user && user.role === 'STUDENT' && (
              <div className="mb-5 p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs flex items-center justify-between">
                <div>
                  <p className="font-bold">Active Student Session</p>
                  <p className="text-[11px] text-sky-700">Signed in as {user.name}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  icon={<ArrowRight className="w-3.5 h-3.5" />}
                  onClick={() => navigate('/student/dashboard')}
                  data-testid="enter-student-portal-btn"
                >
                  Enter Student Portal
                </Button>
              </div>
            )}

            {error && (
              <Alert
                variant="danger"
                className="mb-6"
                onClose={() => setError(null)}
              >
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                label="Email Address or Username"
                type="text"
                autoComplete="username"
                required
                placeholder="you@institution.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                icon={<Mail className="w-4 h-4" />}
                disabled={isSubmitting}
              />

              <div className="space-y-1.5">
                <Input
                  label="Password"
                  type="password"
                  autoComplete="current-password"
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  icon={<Lock className="w-4 h-4" />}
                  disabled={isSubmitting}
                />
                <div className="flex justify-end">
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-sky-600 hover:text-sky-700 hover:underline underline-offset-2"
                  >
                    Forgot password?
                  </Link>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                size="md"
                isLoading={isSubmitting}
                icon={<LogIn className="w-4 h-4" />}
                className="mt-2"
                data-testid="login-submit-btn"
              >
                {selectedPortal === 'STUDENT' ? 'Sign In to Student Portal' : 'Sign In'}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="justify-center text-xs text-slate-600">
            <span>Don&apos;t have an account yet?</span>{' '}
            <Link
              to="/register"
              className="font-bold text-sky-600 hover:text-sky-700 ml-1.5 underline-offset-2 hover:underline"
            >
              Register here
            </Link>
          </CardFooter>
        </Card>

        {/* Security badge */}
        <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Protected with cryptographic hash security & RBAC</span>
        </div>
      </div>
    </div>
  );
};
