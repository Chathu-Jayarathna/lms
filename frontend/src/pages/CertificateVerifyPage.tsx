import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { PublicCertificateVerification } from '../types/lms';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Input,
  Alert,
  LoadingSpinner,
} from '../components/ui';
import { Award, ShieldCheck, ShieldAlert, Search, Calendar, CheckCircle2, Layers } from 'lucide-react';

export const CertificateVerifyPage: React.FC = () => {
  const { code: paramCode } = useParams<{ code?: string }>();
  const navigate = useNavigate();

  const [lookupInput, setLookupInput] = useState(paramCode || '');
  const [loading, setLoading] = useState(Boolean(paramCode));
  const [error, setError] = useState<string | null>(null);
  const [verification, setVerification] = useState<PublicCertificateVerification | null>(null);

  const runVerification = useCallback(async (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setVerification(null);
    try {
      const res = await api.get<any>(`/api/v1/certificates/verify/${encodeURIComponent(trimmed)}`);
      const payload: PublicCertificateVerification = res?.verification || res?.data?.verification || res;
      setVerification(payload);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to verify certificate code.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (paramCode) {
      setLookupInput(paramCode);
      void runVerification(paramCode);
    }
  }, [paramCode, runVerification]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = lookupInput.trim();
    if (!trimmed) return;
    if (trimmed !== paramCode) {
      navigate(`/verify/${encodeURIComponent(trimmed)}`);
    } else {
      void runVerification(trimmed);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-sky-600 text-white flex items-center justify-center mx-auto shadow-sm">
          <Award className="w-6 h-6" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Credential Verification Registry
        </h1>
        <p className="text-sm text-slate-600 max-w-xl mx-auto">
          Verify the authenticity of any certificate issued by Thakral Learning Institute using its Certificate Number or Verification Code.
        </p>
      </div>

      <Card className="border-slate-200">
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input
                placeholder="Enter Certificate Number (TGL-...) or Verification Code (VRF-...)"
                aria-label="Certificate verification code"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                icon={<Search className="w-4 h-4" />}
              />
            </div>
            <Button type="submit" variant="primary" isLoading={loading}>
              Verify Credential
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading && <LoadingSpinner size="md" message="Checking credential registry..." className="py-10" />}

      {!loading && error && (
        <Alert variant="danger" title="Credential Not Verified">
          {error}
        </Alert>
      )}

      {!loading && verification && (
        <Card className={verification.valid ? 'border-emerald-200 bg-emerald-50/30' : 'border-rose-200 bg-rose-50/30'}>
          <CardHeader className="border-b border-slate-200/70">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {verification.valid ? (
                  <ShieldCheck className="w-7 h-7 text-emerald-600 shrink-0" />
                ) : (
                  <ShieldAlert className="w-7 h-7 text-rose-600 shrink-0" />
                )}
                <div>
                  <CardTitle className="text-lg">
                    {verification.valid ? 'Verified Valid Credential' : 'Revoked Credential'}
                  </CardTitle>
                  <CardDescription>
                    Issued by {verification.issuerName}
                  </CardDescription>
                </div>
              </div>
              <Badge variant={verification.valid ? 'success' : 'danger'} size="md">
                {verification.status}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-6 space-y-4 text-sm">
            {verification.status === 'REVOKED' && (
              <Alert variant="danger" title="This Certificate Has Been Revoked">
                Revoked on {verification.revokedAt ? new Date(verification.revokedAt).toLocaleDateString() : 'N/A'}
                {verification.revocationReason ? ` — Reason: ${verification.revocationReason}` : '.'}
              </Alert>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-white border border-slate-200">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Recipient
                </p>
                <p className="font-bold text-slate-900 mt-1">{verification.recipientName}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-slate-200">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {verification.targetType === 'PROGRAMME' ? 'Completed Programme' : 'Completed Course'}
                </p>
                <p className="font-bold text-slate-900 mt-1">{verification.courseTitle}</p>
                {verification.programmeTitle && verification.targetType === 'COURSE' && (
                  <p className="text-xs text-slate-500 mt-0.5">{verification.programmeTitle}</p>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-slate-200">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Certificate Number
                </p>
                <p className="font-mono font-bold text-slate-900 mt-1">{verification.certificateNumber}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-slate-200">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Issue Date
                </p>
                <p className="font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-sky-600" />
                  {new Date(verification.issuedAt).toLocaleDateString()}
                </p>
              </div>
            </div>

            {verification.instructorName && (
              <div className="text-xs text-slate-600 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Lead Instructor: <strong className="text-slate-900">{verification.instructorName}</strong>
              </div>
            )}

            {verification.competencies && verification.competencies.length > 0 && (
              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-2">
                <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-sky-600" />
                  Verified Employability Competencies
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {verification.competencies.map((comp) => (
                    <Badge key={comp} variant="info" size="sm">
                      {comp}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
