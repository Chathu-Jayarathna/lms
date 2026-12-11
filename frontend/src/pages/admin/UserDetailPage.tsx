import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { AdminResetPasswordModal } from '../../components/AdminResetPasswordModal';
import {
  AccountStatus,
  AdminUserDetail,
  DepartmentItem,
  EnrollmentStatus,
  Role,
  TrainerApprovalStatus,
} from '../../types/lms';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import {
  ArrowLeft,
  Shield,
  Clock,
  History,
  KeyRound,
} from 'lucide-react';

export const UserDetailPage: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const { user: currentAdmin } = useAuth();
  const navigate = useNavigate();

  const [userDetail, setUserDetail] = useState<AdminUserDetail | null>(null);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Status Modal State
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [newStatus, setNewStatus] = useState<AccountStatus>('ACTIVE');
  const [statusReason, setStatusReason] = useState('');
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  // Role Modal State
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [newRole, setNewRole] = useState<Role>('STUDENT');
  const [roleSubmitting, setRoleSubmitting] = useState(false);

  // Trainer Approval Modal State
  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [newApprovalStatus, setNewApprovalStatus] = useState<TrainerApprovalStatus>('APPROVED');
  const [approvalNote, setApprovalNote] = useState('');
  const [approvalSubmitting, setApprovalSubmitting] = useState(false);

  // Department & Enrollment Updates
  const [deptSaving, setDeptSaving] = useState(false);

  // Admin Password Reset Modal
  const [resetPwOpen, setResetPwOpen] = useState(false);

  const fetchUser = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const [res, deptRes] = await Promise.all([
        api.get<any>(`/api/v1/admin/users/${userId}`),
        api.get<any>('/api/v1/admin/departments').catch(() => ({ departments: [] })),
      ]);
      const data: AdminUserDetail = res?.user || res?.data?.user || res?.data || res;
      setUserDetail(data);
      setNewStatus(data.accountStatus);
      setNewRole(data.role);
      setNewApprovalStatus(
        data.trainerApprovalStatus && data.trainerApprovalStatus !== 'NONE'
          ? data.trainerApprovalStatus
          : 'APPROVED'
      );
      const deptList = deptRes?.departments || deptRes?.data?.departments || [];
      setDepartments(Array.isArray(deptList) ? deptList : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch user details.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const handleUpdateStatus = async () => {
    if (!userDetail) return;
    if (currentAdmin?.id === userDetail.id && newStatus !== 'ACTIVE') {
      setError('Administrators cannot suspend or deactivate their own active account.');
      setStatusModalOpen(false);
      return;
    }

    setStatusSubmitting(true);
    setError(null);
    try {
      await api.patch(`/api/v1/admin/users/${userDetail.id}/status`, {
        status: newStatus,
        reason: statusReason.trim() || undefined,
      });
      setSuccessMsg(`Status updated to ${newStatus}.`);
      setStatusModalOpen(false);
      setStatusReason('');
      fetchUser();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update account status.');
    } finally {
      setStatusSubmitting(false);
    }
  };

  const handleUpdateRole = async () => {
    if (!userDetail) return;
    if (currentAdmin?.id === userDetail.id && newRole !== 'ADMIN') {
      setError('Administrators cannot demote their own administrative role.');
      setRoleModalOpen(false);
      return;
    }

    setRoleSubmitting(true);
    setError(null);
    try {
      await api.patch(`/api/v1/admin/users/${userDetail.id}/role`, {
        role: newRole,
      });
      setSuccessMsg(`Role updated to ${newRole}.`);
      setRoleModalOpen(false);
      fetchUser();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update user role.');
    } finally {
      setRoleSubmitting(false);
    }
  };

  const handleUpdateTrainerApproval = async () => {
    if (!userDetail) return;
    setApprovalSubmitting(true);
    setError(null);
    try {
      await api.patch(`/api/v1/admin/users/${userDetail.id}/trainer-approval`, {
        status: newApprovalStatus,
        note: approvalNote.trim() || undefined,
      });
      setSuccessMsg(`Trainer approval status updated to ${newApprovalStatus}.`);
      setApprovalModalOpen(false);
      setApprovalNote('');
      fetchUser();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update trainer approval.');
    } finally {
      setApprovalSubmitting(false);
    }
  };

  const handleAssignDepartment = async (departmentId: string) => {
    if (!userDetail) return;
    setDeptSaving(true);
    setError(null);
    try {
      await api.patch(`/api/v1/admin/users/${userDetail.id}/department`, {
        departmentId: departmentId || null,
      });
      setSuccessMsg('User department assignment updated.');
      fetchUser();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update user department.');
    } finally {
      setDeptSaving(false);
    }
  };

  const handleEnrollmentStatusChange = async (enrollmentId: string, status: EnrollmentStatus) => {
    setError(null);
    try {
      await api.patch(`/api/v1/admin/enrollments/${enrollmentId}/status`, { status });
      setSuccessMsg(`Enrollment status updated to ${status}.`);
      fetchUser();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update enrollment status.');
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading user account details..." className="py-24" />;
  }

  if (!userDetail) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate('/admin/users')} className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Back to Users Directory
        </Button>
        <Alert variant="danger" title="User Not Found">
          {error || 'The requested user could not be located in the platform database.'}
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Navigation Breadcrumb */}
      <div>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => navigate('/admin/users')}
          className="gap-1.5 text-slate-500 hover:text-slate-800 -ml-2 mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Users Directory
        </Button>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{userDetail.name}</h1>
            <p className="text-xs sm:text-sm text-slate-500">Account identity oversight and security timeline</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(userDetail.role === 'INSTRUCTOR' || (userDetail.trainerApprovalStatus && userDetail.trainerApprovalStatus !== 'NONE')) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setApprovalModalOpen(true)}
                className="gap-1.5 font-semibold text-amber-700 border-amber-200 hover:bg-amber-50"
              >
                <Shield className="w-4 h-4" />
                Trainer Approval
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRoleModalOpen(true)}
              className="gap-1.5 font-semibold text-indigo-700 border-indigo-200 hover:bg-indigo-50"
            >
              <Shield className="w-4 h-4" />
              Change Role
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStatusModalOpen(true)}
              className="gap-1.5 font-semibold text-slate-700"
            >
              <Clock className="w-4 h-4" />
              Status
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setResetPwOpen(true)}
              className="gap-1.5 font-semibold text-sky-700 border-sky-200 hover:bg-sky-50"
            >
              <KeyRound className="w-4 h-4" />
              Reset Password
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Administrative Alert" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {successMsg && (
        <Alert variant="success" title="Success" onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}

      {/* Account Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Profile Card */}
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle className="text-sm">Account Identity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700 text-lg">
                {userDetail.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-slate-900 text-sm">{userDetail.name}</p>
                <p className="text-slate-500 truncate">{userDetail.email}</p>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Platform Role</span>
                <Badge
                  variant={
                    userDetail.role === 'ADMIN'
                      ? 'danger'
                      : userDetail.role === 'INSTRUCTOR'
                      ? 'warning'
                      : 'info'
                  }
                  size="sm"
                >
                  {userDetail.role}
                </Badge>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500">Account Status</span>
                <Badge
                  variant={
                    userDetail.accountStatus === 'ACTIVE'
                      ? 'success'
                      : userDetail.accountStatus === 'SUSPENDED'
                      ? 'danger'
                      : 'outline'
                  }
                  size="sm"
                >
                  {userDetail.accountStatus}
                </Badge>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500">Account ID</span>
                <span className="font-mono text-[10px] text-slate-400 truncate max-w-[140px]">{userDetail.id}</span>
              </div>

              {(userDetail.role === 'INSTRUCTOR' ||
                (userDetail.trainerApprovalStatus && userDetail.trainerApprovalStatus !== 'NONE')) && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Trainer Approval</span>
                  <Badge
                    variant={
                      userDetail.trainerApprovalStatus === 'APPROVED'
                        ? 'success'
                        : userDetail.trainerApprovalStatus === 'REJECTED'
                        ? 'danger'
                        : 'warning'
                    }
                    size="sm"
                  >
                    {userDetail.trainerApprovalStatus || 'APPROVED'}
                  </Badge>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 shrink-0">Department</span>
                {departments.length > 0 ? (
                  <select
                    aria-label="Assign Department"
                    disabled={deptSaving}
                    value={userDetail.departmentId || ''}
                    onChange={(e) => handleAssignDepartment(e.target.value)}
                    className="border border-slate-200 rounded px-2 py-1 text-[11px] text-slate-700 max-w-[160px]"
                  >
                    <option value="">Unassigned</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-slate-700 font-medium">
                    {userDetail.department?.name || 'Unassigned'}
                  </span>
                )}
              </div>

              {userDetail.organization && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Organization</span>
                  <span className="text-slate-700 font-medium truncate max-w-[160px]">
                    {userDetail.organization.name}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-slate-500">Created At</span>
                <span className="text-slate-700">{new Date(userDetail.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Learning or Teaching Activity Card */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">
              {userDetail.role === 'INSTRUCTOR' ? 'Authored Courses & Programme Assignments' : 'Enrolled Course Tracks & Cohorts'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {userDetail.role === 'INSTRUCTOR' ? (
              userDetail.authoredCourses && userDetail.authoredCourses.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {userDetail.authoredCourses.map((c) => (
                    <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-slate-800">{c.title}</p>
                        <p className="text-[11px] text-slate-400">Created: {new Date(c.createdAt).toLocaleDateString()}</p>
                      </div>
                      <Badge variant={c.publicationStatus === 'PUBLISHED' ? 'success' : 'warning'} size="sm">
                        {c.publicationStatus}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">No courses currently authored by this instructor.</p>
              )
            ) : (
              userDetail.enrollments && userDetail.enrollments.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {userDetail.enrollments.map((e) => (
                    <div key={e.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-slate-800">{e.course.title}</p>
                        <p className="text-[11px] text-slate-400">Enrolled: {new Date(e.enrolledAt).toLocaleDateString()}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Enrollment status for ${e.course.title}`}
                          value={e.status}
                          onChange={(ev) => handleEnrollmentStatusChange(e.id, ev.target.value as EnrollmentStatus)}
                          className="border border-slate-200 rounded px-2 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="COMPLETED">COMPLETED</option>
                          <option value="DROPPED">DROPPED</option>
                        </select>
                        <Badge variant={e.status === 'COMPLETED' ? 'success' : e.status === 'DROPPED' ? 'danger' : 'info'} size="sm">
                          {e.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">No course enrollments on record for this student.</p>
              )
            )}

            {/* Cohorts & Programme Trainer Assignments */}
            {userDetail.cohortMemberships && userDetail.cohortMemberships.length > 0 && (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Cohort &amp; Batch Memberships
                </p>
                <div className="flex flex-wrap gap-2">
                  {userDetail.cohortMemberships.map((m) => (
                    <Badge key={m.id} variant="outline" size="sm">
                      {m.cohort.name} ({m.cohort.cohortType})
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {userDetail.programmeAssignments && userDetail.programmeAssignments.length > 0 && (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Assigned Training Programmes
                </p>
                <div className="space-y-1.5">
                  {userDetail.programmeAssignments.map((pa) => (
                    <div key={pa.id} className="flex items-center justify-between text-xs bg-slate-50 px-3 py-1.5 rounded">
                      <span className="font-semibold text-slate-800">{pa.programme.title}</span>
                      <Badge variant="info" size="sm">{pa.assignmentRole.replace('_', ' ')}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Security Audit Timeline */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-500" />
            <CardTitle className="text-sm">Security Audit &amp; Activity History</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {(userDetail.activityHistory ?? userDetail.auditLogs ?? []).length > 0 ? (
            <div className="space-y-3">
              {(userDetail.activityHistory ?? userDetail.auditLogs ?? []).map((log) => (
                <div key={log.id} className="flex items-start gap-3 text-xs border-b border-slate-100 pb-2.5 last:border-b-0">
                  <div className="p-1.5 bg-slate-100 text-slate-600 rounded-md shrink-0">
                    <Shield className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-slate-900">{log.action}</p>
                      <span className="text-[10px] text-slate-400 font-mono">{new Date(log.createdAt).toLocaleString()}</span>
                    </div>
                    {log.metadata && (
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5 truncate">{log.metadata}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">No administrative events recorded for this user.</p>
          )}
        </CardContent>
      </Card>

      {/* Status Modal */}
      {statusModalOpen && (
        <Modal
          isOpen={statusModalOpen}
          onClose={() => setStatusModalOpen(false)}
          title={`Update Account Status: ${userDetail.name}`}
        >
          <div className="space-y-4 text-xs">
            <Select
              label="New Status"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as AccountStatus)}
              options={[
                { value: 'ACTIVE', label: 'ACTIVE' },
                { value: 'SUSPENDED', label: 'SUSPENDED' },
                { value: 'INACTIVE', label: 'INACTIVE' },
              ]}
            />

            <Textarea
              label="Reason"
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              placeholder="Audit logging reason..."
              rows={3}
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button variant="ghost" size="sm" onClick={() => setStatusModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleUpdateStatus} disabled={statusSubmitting}>
                {statusSubmitting ? 'Updating...' : 'Save Status'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Role Modal */}
      {roleModalOpen && (
        <Modal
          isOpen={roleModalOpen}
          onClose={() => setRoleModalOpen(false)}
          title={`Change Role: ${userDetail.name}`}
        >
          <div className="space-y-4 text-xs">
            <Select
              label="Select Role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as Role)}
              options={[
                { value: 'STUDENT', label: 'STUDENT' },
                { value: 'INSTRUCTOR', label: 'INSTRUCTOR' },
                { value: 'ADMIN', label: 'ADMIN' },
              ]}
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button variant="ghost" size="sm" onClick={() => setRoleModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleUpdateRole} disabled={roleSubmitting}>
                {roleSubmitting ? 'Updating...' : 'Save Role'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Trainer Approval Modal */}
      {approvalModalOpen && (
        <Modal
          isOpen={approvalModalOpen}
          onClose={() => setApprovalModalOpen(false)}
          title={`Trainer Approval: ${userDetail.name}`}
        >
          <div className="space-y-4 text-xs">
            <Select
              label="Approval Decision"
              value={newApprovalStatus}
              onChange={(e) => setNewApprovalStatus(e.target.value as TrainerApprovalStatus)}
              options={[
                { value: 'APPROVED', label: 'APPROVED - Allow course authoring & cohort leadership' },
                { value: 'PENDING', label: 'PENDING - Hold for review' },
                { value: 'REJECTED', label: 'REJECTED - Restrict trainer capabilities' },
              ]}
            />
            <Textarea
              label="Approval Note"
              value={approvalNote}
              onChange={(e) => setApprovalNote(e.target.value)}
              placeholder="Optional verification note..."
              rows={3}
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button variant="ghost" size="sm" onClick={() => setApprovalModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant={newApprovalStatus === 'REJECTED' ? 'danger' : 'primary'}
                size="sm"
                onClick={handleUpdateTrainerApproval}
                disabled={approvalSubmitting}
              >
                {approvalSubmitting ? 'Saving...' : `Save Decision (${newApprovalStatus})`}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      <AdminResetPasswordModal
        targetUser={userDetail}
        isOpen={resetPwOpen}
        onClose={() => setResetPwOpen(false)}
        onSuccess={(msg) => setSuccessMsg(msg)}
      />
    </div>
  );
};
