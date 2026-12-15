import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardFooter } from '../components/ui/Card';
import { Alert } from '../components/ui/Alert';
import { UserPlus, User, Mail, Lock, ShieldCheck } from 'lucide-react';
import { ApiClientError } from '../types/api';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Please provide your full legal name.');
      return;
    }

    if (!email.trim()) {
      setError('Please provide a valid email address.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please verify your password entry.');
      return;
    }

    setIsSubmitting(true);
    try {
      await register(name.trim(), email.trim(), password);
      // New public registrations are strictly STUDENT role
      navigate('/student/dashboard', { replace: true });
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Registration could not be completed. Please try again.');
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
            Create Student Learning Account
          </h2>
          <p className="mt-1 text-xs text-slate-500 font-medium">
            Join Thakral Global Learning • Employability Skills Platform
          </p>
        </div>

        {/* Register Card */}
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
                label="Full Name"
                type="text"
                autoComplete="name"
                required
                placeholder="Jane Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                icon={<User className="w-4 h-4" />}
                disabled={isSubmitting}
              />

              <Input
                label="Email Address"
                type="email"
                autoComplete="email"
                required
                placeholder="jane.doe@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                icon={<Mail className="w-4 h-4" />}
                disabled={isSubmitting}
              />

              <Input
                label="Password"
                type="password"
                autoComplete="new-password"
                required
                placeholder="Minimum 8 characters"
                helperText="Must be at least 8 characters long."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                icon={<Lock className="w-4 h-4" />}
                disabled={isSubmitting}
              />

              <Input
                label="Confirm Password"
                type="password"
                autoComplete="new-password"
                required
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                icon={<Lock className="w-4 h-4" />}
                disabled={isSubmitting}
              />

              <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                After registering, browse our certification programmes and submit a programme enrollment request for Administrator approval to unlock courses and learning materials.
              </p>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                size="md"
                isLoading={isSubmitting}
                icon={<UserPlus className="w-4 h-4" />}
                className="mt-2"
              >
                Create Account
              </Button>
            </form>
          </CardContent>

          <CardFooter className="justify-center text-xs text-slate-600">
            <span>Already registered?</span>{' '}
            <Link
              to="/login"
              className="font-bold text-sky-600 hover:text-sky-700 ml-1.5 underline-offset-2 hover:underline"
            >
              Sign In here
            </Link>
          </CardFooter>
        </Card>

        {/* Security badge */}
        <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Role escalation prevented • Student credentials encrypted</span>
        </div>
      </div>
    </div>
  );
};
