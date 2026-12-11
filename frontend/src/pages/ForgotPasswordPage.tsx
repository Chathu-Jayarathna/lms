import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardFooter } from '../components/ui/Card';
import { Alert } from '../components/ui/Alert';
import { Mail, ArrowLeft, Send, KeyRound } from 'lucide-react';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [emailDeliveryEnabled, setEmailDeliveryEnabled] = useState<boolean | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedMsg(null);
    setEmailDeliveryEnabled(null);

    const trimmed = email.trim();
    if (!trimmed) {
      setError('Please enter your registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<{ message?: string; emailDeliveryEnabled?: boolean }>(
        '/api/v1/auth/forgot-password',
        { email: trimmed }
      );
      setEmailDeliveryEnabled(
        typeof res?.emailDeliveryEnabled === 'boolean' ? res.emailDeliveryEnabled : null
      );
      setSubmittedMsg(
        res?.message ||
          'If an account with that email exists, password reset instructions have been processed.'
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to process password reset request.');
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
            Reset Your Password
          </h1>
          <p className="mt-1 text-xs text-slate-500 font-medium">
            Enter your account email address to request a single-use reset link.
          </p>
        </div>

        <Card>
          <CardContent className="pt-6 space-y-4">
            {error && (
              <Alert variant="danger" onClose={() => setError(null)}>
                {error}
              </Alert>
            )}

            {submittedMsg && (
              <Alert
                variant={emailDeliveryEnabled === false ? 'warning' : 'success'}
                title={emailDeliveryEnabled === false ? 'Administrator Assistance Needed' : 'Request Processed'}
              >
                <p>{submittedMsg}</p>
                {emailDeliveryEnabled === false ? (
                  <p className="mt-2 text-[11px] font-medium">
                    External SMTP email delivery is not configured on this instance. Please ask an Administrator to generate a temporary password from Admin → Users.
                  </p>
                ) : (
                  <p className="mt-2 text-[11px] opacity-90">
                    Check your inbox for a 15-minute single-use password reset link, or ask your Administrator for direct reset assistance.
                  </p>
                )}
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                label="Email Address"
                type="email"
                autoComplete="email"
                required
                placeholder="you@institution.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                icon={<Mail className="w-4 h-4" />}
                disabled={submitting}
              />

              <Button
                type="submit"
                variant="primary"
                fullWidth
                size="md"
                isLoading={submitting}
                icon={<Send className="w-4 h-4" />}
              >
                Request Password Reset
              </Button>
            </form>
          </CardContent>

          <CardFooter className="justify-between text-xs text-slate-600">
            <Link
              to="/login"
              className="inline-flex items-center gap-1 font-semibold text-sky-600 hover:text-sky-700 hover:underline underline-offset-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </Link>
            <Link
              to="/reset-password"
              className="font-semibold text-slate-600 hover:text-slate-900 hover:underline underline-offset-2"
            >
              Have a reset token?
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};
