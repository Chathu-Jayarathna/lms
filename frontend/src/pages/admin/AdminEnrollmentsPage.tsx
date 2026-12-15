import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { Programme, ProgrammeEnrollmentItem } from '../../types/lms';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { formatApiErrorDiagnostic } from '../../utils/apiParsers';
import {
  CheckCircle2,
  Clock,
  Search,
  UserCheck,
  XCircle,
  History,
  User as UserIcon,
  Layers,
  Filter,
} from 'lucide-react';

interface EnrollmentSummary {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

export const AdminEnrollmentsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get('status');
  const highlightedId = searchParams.get('requestId');

  const [requests, setRequests] = useState<ProgrammeEnrollmentItem[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [summary, setSummary] = useState<EnrollmentSummary>({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>(
    initialStatus === 'PENDING' || initialStatus === 'APPROVED' || initialStatus === 'REJECTED'
      ? initialStatus
      : 'ALL'
  );
  const [programmeFilter, setProgrammeFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<ProgrammeEnrollmentItem | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');

  // History modal state
  const [historyTarget, setHistoryTarget] = useState<ProgrammeEnrollmentItem | null>(null);

  const fetchProgrammes = useCallback(async () => {
    try {
      const res = await api.get<any>('/api/v1/programmes?limit=100');
      const items = res?.programmes || res?.data?.programmes || res?.items || [];
      if (Array.isArray(items)) setProgrammes(items);
    } catch {
      // non-fatal
    }
  }, []);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number> = {
        status: statusFilter,
        page,
        limit: 20,
      };
      if (programmeFilter !== 'ALL') {
        params.programmeId = programmeFilter;
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }
      const res = await api.get<any>('/api/v1/admin/programme-enrollments', params);
      const data = res?.data || res;
      const list = Array.isArray(data?.requests) ? data.requests : [];
      setRequests(list);
      if (data?.summary) {
        setSummary(data.summary);
      }
      if (data?.pagination) {
        setTotalPages(Math.max(1, Number(data.pagination.totalPages || 1)));
      }
    } catch (err: unknown) {
      setError(formatApiErrorDiagnostic(err, 'Failed to load programme enrollment requests.').message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, programmeFilter, searchQuery, page]);

  useEffect(() => {
    void fetchProgrammes();
  }, [fetchProgrammes]);

  useEffect(() => {
    void fetchRequests();
  }, [fetchRequests]);

  const handleStatusTabChange = (nextStatus: 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED') => {
    setStatusFilter(nextStatus);
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (nextStatus === 'ALL') {
      nextParams.delete('status');
    } else {
      nextParams.set('status', nextStatus);
    }
    nextParams.delete('requestId');
    setSearchParams(nextParams, { replace: true });
  };

  const handleApprove = async (reqItem: ProgrammeEnrollmentItem) => {
    if (!reqItem.id) return;
    setProcessingId(reqItem.id);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await api.post<any>(`/api/v1/admin/programme-enrollments/${reqItem.id}/approve`);
      setSuccessMsg(
        res?.message ||
          `Approved ${reqItem.student?.name || 'student'} for "${reqItem.programme?.title || 'programme'}".`
      );
      await fetchRequests();
    } catch (err: unknown) {
      setError(formatApiErrorDiagnostic(err, 'Unable to approve enrollment request.').message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget?.id) return;
    setProcessingId(rejectTarget.id);
    setError(null);
    setSuccessMsg(null);
    try {
      const payload = rejectReason.trim() ? { reason: rejectReason.trim() } : {};
      const res = await api.post<any>(
        `/api/v1/admin/programme-enrollments/${rejectTarget.id}/reject`,
        payload
      );
      setSuccessMsg(
        res?.message ||
          `Rejected enrollment request for ${rejectTarget.student?.name || 'student'}.`
      );
      setRejectTarget(null);
      setRejectReason('');
      await fetchRequests();
    } catch (err: unknown) {
      setError(formatApiErrorDiagnostic(err, 'Unable to reject enrollment request.').message);
    } finally {
      setProcessingId(null);
    }
  };

  const renderStatusBadge = (status: string, label?: string) => {
    if (status === 'APPROVED') {
      return <Badge variant="success" size="sm">{label || 'Approved'}</Badge>;
    }
    if (status === 'PENDING') {
      return <Badge variant="warning" size="sm">{label || 'Pending Approval'}</Badge>;
    }
    if (status === 'REJECTED') {
      return <Badge variant="danger" size="sm">{label || 'Rejected'}</Badge>;
    }
    return <Badge variant="outline" size="sm">{label || 'Not Enrolled'}</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Programme Enrollment Approvals
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Review student programme enrollment requests, inspect learner history, and approve or reject access.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void fetchRequests()}>
          Refresh Queue
        </Button>
      </div>

      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {successMsg && (
        <Alert variant="success" onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">Total Requests</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{summary.total}</h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">Pending Review</p>
              <h3 className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">{summary.pending}</h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">Approved</p>
              <h3 className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{summary.approved}</h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">Rejected</p>
              <h3 className="text-2xl font-bold text-rose-700 mt-1 tabular-nums">{summary.rejected}</h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <XCircle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Status Tabs */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((tab) => (
              <Button
                key={tab}
                size="xs"
                variant={statusFilter === tab ? 'primary' : 'outline'}
                onClick={() => handleStatusTabChange(tab)}
              >
                {tab === 'ALL'
                  ? `All (${summary.total})`
                  : tab === 'PENDING'
                    ? `Pending (${summary.pending})`
                    : tab === 'APPROVED'
                      ? `Approved (${summary.approved})`
                      : `Rejected (${summary.rejected})`}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6">
              <Input
                type="text"
                aria-label="Search students or programmes"
                placeholder="Search student name, email, student ID, or programme..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                icon={<Search className="w-4 h-4" />}
              />
            </div>

            <div className="md:col-span-6">
              <Select
                aria-label="Filter by programme"
                value={programmeFilter}
                onChange={(e) => {
                  setProgrammeFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All Certification Programmes' },
                  ...programmes.map((p) => ({
                    value: p.id,
                    label: `${p.code ? `[${p.code}] ` : ''}${p.title}`,
                  })),
                ]}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Requests List */}
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Filter className="w-4 h-4 text-sky-600" />
              Enrollment Requests ({requests.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Approving a request immediately unlocks the student&apos;s access to enroll in courses within that programme.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingSpinner size="md" message="Loading enrollment requests..." className="py-12" />
          ) : requests.length === 0 ? (
            <EmptyState
              icon={<UserCheck className="w-8 h-8 text-slate-400" />}
              title="No Enrollment Requests Found"
              description="No student programme enrollment requests match the selected status or search filter."
            />
          ) : (
            <div className="space-y-3">
              {requests.map((item) => {
                const isHighlighted = highlightedId && item.id === highlightedId;
                const isPending = item.status === 'PENDING';
                const isBusy = processingId === item.id;

                return (
                  <div
                    key={item.id || `${item.studentId}-${item.programmeId}`}
                    className={`p-4 rounded-xl border transition-all space-y-3 ${
                      isHighlighted
                        ? 'border-sky-400 bg-sky-50/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {renderStatusBadge(item.status, item.statusLabel)}
                          {item.programme?.code && (
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                              {item.programme.code}
                            </span>
                          )}
                          {item.requestedAt && (
                            <span className="text-[11px] text-slate-500">
                              Requested: {new Date(item.requestedAt).toLocaleString()}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                          <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                            <UserIcon className="w-4 h-4 text-sky-600" />
                            {item.student?.name || 'Student'}
                          </span>
                          <span className="text-xs text-slate-600">{item.student?.email}</span>
                          {item.student?.id && (
                            <span className="text-[11px] font-mono text-slate-400">
                              ID: {item.student.id}
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-700 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span>
                            Programme: <strong>{item.programme?.title || item.programmeId}</strong>
                          </span>
                        </div>

                        {item.requestNotes && (
                          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                            <strong className="text-slate-700">Student Notes:</strong> {item.requestNotes}
                          </p>
                        )}

                        {item.status === 'REJECTED' && item.rejectionReason && (
                          <p className="text-xs text-rose-800 bg-rose-50 border border-rose-100 rounded-lg p-2.5">
                            <strong>Rejection Reason:</strong> {item.rejectionReason}
                          </p>
                        )}

                        {item.reviewedAt && (
                          <p className="text-[11px] text-slate-500">
                            Reviewed {new Date(item.reviewedAt).toLocaleString()}
                            {item.reviewedBy ? ` by ${item.reviewedBy.name}` : ''}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isPending && (
                          <>
                            <Button
                              variant="primary"
                              size="xs"
                              isLoading={isBusy}
                              disabled={Boolean(processingId)}
                              onClick={() => void handleApprove(item)}
                              className="bg-emerald-600 hover:bg-emerald-700 border-none gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </Button>
                            <Button
                              variant="danger"
                              size="xs"
                              disabled={Boolean(processingId)}
                              onClick={() => {
                                setRejectTarget(item);
                                setRejectReason('');
                              }}
                              className="gap-1"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </Button>
                          </>
                        )}
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => setHistoryTarget(item)}
                          className="gap-1"
                        >
                          <History className="w-3.5 h-3.5" />
                          History ({item.history?.length ?? 0})
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-200">
              <p className="text-xs text-slate-500">
                Page <strong>{page}</strong> of <strong>{totalPages}</strong>
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="xs"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reject Request Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => {
          if (!processingId) {
            setRejectTarget(null);
            setRejectReason('');
          }
        }}
        title="Reject Programme Enrollment Request"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            You are rejecting the enrollment request for{' '}
            <strong>{rejectTarget?.student?.name}</strong> in{' '}
            <strong>{rejectTarget?.programme?.title}</strong>. The student will remain blocked from accessing
            programme courses and materials, and will receive a notification with your reason.
          </p>

          <Textarea
            label="Rejection Reason (Optional)"
            rows={3}
            placeholder="e.g., Missing foundational prerequisite AZ-900 or wrong cohort track..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            disabled={Boolean(processingId)}
          />

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              disabled={Boolean(processingId)}
              onClick={() => {
                setRejectTarget(null);
                setRejectReason('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={Boolean(processingId)}
              onClick={() => void handleConfirmReject()}
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>

      {/* Decision History Modal */}
      <Modal
        isOpen={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title="Enrollment Decision History"
      >
        {historyTarget && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p>
                <strong>Student:</strong> {historyTarget.student?.name} ({historyTarget.student?.email})
              </p>
              <p>
                <strong>Programme:</strong> {historyTarget.programme?.title}
              </p>
              <div className="flex items-center gap-2 pt-1">
                <span>Current Status:</span>
                {renderStatusBadge(historyTarget.status, historyTarget.statusLabel)}
              </div>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {(!historyTarget.history || historyTarget.history.length === 0) ? (
                <p className="text-xs text-slate-500 italic">No recorded history events.</p>
              ) : (
                historyTarget.history.map((ev) => (
                  <div key={ev.id} className="p-3 rounded-lg border border-slate-200 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{ev.action}</span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(ev.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-slate-600">
                      Status: {ev.fromStatus || 'NONE'} → <strong>{ev.toStatus}</strong>
                      {ev.actor ? ` · Actor: ${ev.actor.name} (${ev.actor.role})` : ''}
                    </p>
                    {ev.reason && (
                      <p className="text-slate-700 bg-slate-50 p-2 rounded border border-slate-100">
                        Note / Reason: {ev.reason}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
