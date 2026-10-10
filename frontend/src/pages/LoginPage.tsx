import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardFooter } from '../components/ui/Card';
import { Alert } from '../components/ui/Alert';
import { LogIn, Mail, Lock, ShieldCheck } from 'lucide-react';
import { ApiClientError } from '../types/api';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fromLocation = (location.state as any)?.from?.pathname;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please provide both your email address and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      // Determine redirection path
      if (fromLocation) {
        navigate(fromLocation, { replace: true });
      } else if (user.role === 'ADMIN') {
        navigate('/admin/dashboard', { replace: true });
      } else if (user.role === 'INSTRUCTOR') {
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

  const handleFillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    setError(null);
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
                label="Email Address"
                type="email"
                autoComplete="email"
                required
                placeholder="learner@tgl.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                icon={<Mail className="w-4 h-4" />}
                disabled={isSubmitting}
              />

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

              <Button
                type="submit"
                variant="primary"
                fullWidth
                size="md"
                isLoading={isSubmitting}
                icon={<LogIn className="w-4 h-4" />}
                className="mt-2"
              >
                Sign In
              </Button>
            </form>

            {/* Demo Account Quick-Fill Buttons for Evaluation */}
            <div className="mt-6 pt-6 border-t border-slate-100">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-2.5">
                Quick Test Credentials
              </span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleFillDemo('student@tgl.local')}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 transition text-center"
                >
                  Student
                </button>
                <button
                  type="button"
                  onClick={() => handleFillDemo('instructor@tgl.local')}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 transition text-center"
                >
                  Instructor
                </button>
                <button
                  type="button"
                  onClick={() => handleFillDemo('admin@tgl.local')}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 transition text-center"
                >
                  Admin
                </button>
              </div>
            </div>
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
