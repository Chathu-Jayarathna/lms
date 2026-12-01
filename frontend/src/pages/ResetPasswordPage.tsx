import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardFooter } from '../components/ui/Card';
import { Alert } from '../components/ui/Alert';
import { Lock, KeyRound, CheckCircle2, ArrowLeft } from 'lucide-react';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token.trim()) {
      setError('Password reset token is required.');
      return;
    }

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/api/v1/auth/reset-password', {
        token: token.trim(),
        newPassword,
      });
      setSuccess(true);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-sky-600 flex items-center justify-center text-white shadow-md mb-3">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Set a New Password
          </h1>
          <p className="mt-1 text-xs text-slate-500 font-medium">
            Use a strong password containing uppercase, lowercase, and numeric characters.
          </p>
        </div>

        <Card>
          <CardContent className="pt-6 space-y-4">
            {error && (
              <Alert variant="danger" onClose={() => setError(null)}>
                {error}
              </Alert>
            )}

            {success ? (
              <Alert variant="success" title="Password Updated">
                <p>Your password has been reset cleanly. You can now sign in with your new credentials.</p>
                <div className="mt-3">
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 font-bold text-emerald-900 underline"
                  >
                    Proceed to Sign In
                  </Link>
                </div>
              </Alert>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Input
                  label="Reset Token"
                  type="text"
                  required
                  placeholder="Paste your single-use reset token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  icon={<KeyRound className="w-4 h-4" />}
                  disabled={submitting}
                />

                <Input
                  label="New Password"
                  type="password"
                  autoComplete="new-password"
                  required
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  icon={<Lock className="w-4 h-4" />}
                  disabled={submitting}
                />

                <Input
                  label="Confirm New Password"
                  type="password"
                  autoComplete="new-password"
                  required
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  icon={<Lock className="w-4 h-4" />}
                  disabled={submitting}
                />

                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  size="md"
                  isLoading={submitting}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  Update Password
                </Button>
              </form>
            )}
          </CardContent>

          <CardFooter className="justify-center text-xs text-slate-600">
            <Link
              to="/login"
              className="inline-flex items-center gap-1 font-semibold text-sky-600 hover:text-sky-700 hover:underline underline-offset-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Sign In
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};
