import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Modal, Button, Input, Textarea, Alert } from './ui';
import { KeyRound, CheckCircle } from 'lucide-react';

export interface ResetPasswordTarget {
  id: string;
  name: string;
  email: string;
}

interface AdminResetPasswordModalProps {
  targetUser: ResetPasswordTarget | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const AdminResetPasswordModal: React.FC<AdminResetPasswordModalProps> = ({
  targetUser,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [customPassword, setCustomPassword] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issuedResult, setIssuedResult] = useState<{
    email: string;
    temporaryPassword: string;
    wasGenerated: boolean;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCustomPassword('');
      setReason('');
      setError(null);
      setIssuedResult(null);
    }
  }, [isOpen, targetUser?.id]);

  if (!targetUser) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, string> = {};
      if (customPassword.trim()) payload.newPassword = customPassword.trim();
      if (reason.trim()) payload.reason = reason.trim();

      const res = await api.post<{
        userId: string;
        email: string;
        temporaryPassword: string;
        wasGenerated: boolean;
      }>(`/api/v1/admin/users/${targetUser.id}/reset-password`, payload);

      setIssuedResult({
        email: res.email,
        temporaryPassword: res.temporaryPassword,
        wasGenerated: res.wasGenerated,
      });
      if (onSuccess) {
        onSuccess(`Password reset completed for ${targetUser.email}.`);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to reset user password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Reset Password: ${targetUser.name}`}
    >
      <div className="space-y-4 text-xs">
        {error && (
          <Alert variant="danger" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {issuedResult ? (
          <div className="space-y-4">
            <Alert variant="success" title="Temporary Password Issued">
              <div className="space-y-2">
                <p>
                  Active sessions for <strong>{issuedResult.email}</strong> have been invalidated. Provide this one-time password to the user securely and advise them to change it after signing in:
                </p>
                <div className="p-2.5 rounded-lg bg-slate-900 text-emerald-300 font-mono text-sm select-all break-all">
                  {issuedResult.temporaryPassword}
                </div>
              </div>
            </Alert>
            <div className="flex justify-end pt-2 border-t border-slate-200">
              <Button variant="primary" size="sm" onClick={onClose} icon={<CheckCircle className="w-4 h-4" />}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-slate-600 leading-relaxed">
              Issuing an administrative password reset for <strong>{targetUser.email}</strong> immediately revokes their active tokens. Leave the custom password field blank to generate a compliant random temporary password automatically.
            </p>

            <Input
              label="Custom Temporary Password (Optional)"
              type="text"
              placeholder="Leave blank to auto-generate strong password"
              value={customPassword}
              onChange={(e) => setCustomPassword(e.target.value)}
              disabled={submitting}
              helperText="If entered manually: min 8 chars with uppercase, lowercase, number, and symbol."
            />

            <Textarea
              label="Audit Reason (Optional)"
              rows={2}
              placeholder="e.g. Verified student account recovery request"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={submitting}
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={submitting}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={submitting}
                icon={<KeyRound className="w-3.5 h-3.5" />}
              >
                Reset Password
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
