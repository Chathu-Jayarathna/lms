import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { AdminResetPasswordModal } from '../../components/AdminResetPasswordModal';
import {
  AccountStatus,
  AdminUserItem,
  AdminUserSummary,
  CohortItem,
  DepartmentItem,
  PaginationMeta,
  Role,
  TrainerApprovalStatus,
} from '../../types/lms';
import {
  Card,
  CardContent,
  Button,
  Badge,
  Input,
  Select,
  Textarea,
  Alert,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  SortableTableHead,
  TableCell,
  SortDirection,
  LoadingSpinner,
  EmptyState,
  Modal,
} from '../../components/ui';
import {
  Users,
  Search,
  UserPlus,
  Shield,
  ChevronLeft,
  ChevronRight,
  Eye,
  Clock,
  KeyRound,
} from 'lucide-react';

export const UserDirectoryPage: React.FC = () => {
  const { user: currentAdmin } = useAuth();
  const navigate = useNavigate();

  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [summary, setSummary] = useState<AdminUserSummary | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | Role>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AccountStatus>('ALL');
  const [approvalFilter, setApprovalFilter] = useState<'ALL' | TrainerApprovalStatus>('ALL');
  const [departmentFilter, setDepartmentFilter] = useState<string>('');
  const [cohortFilter, setCohortFilter] = useState<string>('');
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [cohorts, setCohorts] = useState<CohortItem[]>([]);
  const [currentPage, setCurrentPage] = useState(1);

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState<
    'ACTIVATE' | 'SUSPEND' | 'DEACTIVATE' | 'APPROVE_TRAINERS' | 'ASSIGN_DEPARTMENT' | 'ASSIGN_COHORT'
  >('ACTIVATE');
  const [bulkDeptId, setBulkDeptId] = useState<string>('');
  const [bulkCohortId, setBulkCohortId] = useState<string>('');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  // Trainer Approval Modal State
  const [approvalTarget, setApprovalTarget] = useState<AdminUserItem | null>(null);
  const [newApprovalStatus, setNewApprovalStatus] = useState<TrainerApprovalStatus>('APPROVED');
  const [approvalNote, setApprovalNote] = useState('');
  const [approvalSubmitting, setApprovalSubmitting] = useState(false);

  // Admin Password Reset Modal State
  const [resetPasswordTarget, setResetPasswordTarget] = useState<AdminUserItem | null>(null);

  // Sort state
  const [sortField, setSortField] = useState<'name' | 'role' | 'accountStatus' | 'createdAt'>('createdAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const handleSort = (field: 'name' | 'role' | 'accountStatus' | 'createdAt') => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'createdAt' ? 'desc' : 'asc');
    }
  };

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      const factor = sortDir === 'asc' ? 1 : -1;
      if (sortField === 'createdAt') {
        return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * factor;
      }
      return String(a[sortField] || '').localeCompare(String(b[sortField] || '')) * factor;
    });
  }, [users, sortField, sortDir]);

  // Status Change Modal State
  const [statusTarget, setStatusTarget] = useState<AdminUserItem | null>(null);
  const [newStatus, setNewStatus] = useState<AccountStatus>('ACTIVE');
  const [statusReason, setStatusReason] = useState('');
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  // Role Assignment Modal State
  const [roleTarget, setRoleTarget] = useState<AdminUserItem | null>(null);
  const [newRole, setNewRole] = useState<Role>('STUDENT');
  const [roleSubmitting, setRoleSubmitting] = useState(false);

  // Create User Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createRole, setCreateRole] = useState<Role>('STUDENT');
  const [createStatus, setCreateStatus] = useState<AccountStatus>('ACTIVE');
  const [createDepartmentId, setCreateDepartmentId] = useState<string>('');
  const [createTrainerApproval, setCreateTrainerApproval] = useState<TrainerApprovalStatus>('APPROVED');
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const fetchOrgMetadata = useCallback(async () => {
    try {
      const [deptRes, cohortRes] = await Promise.all([
        api.get<any>('/api/v1/admin/departments').catch(() => ({ departments: [] })),
        api.get<any>('/api/v1/admin/cohorts').catch(() => ({ cohorts: [] })),
      ]);
      setDepartments(deptRes?.departments || deptRes?.data?.departments || []);
      setCohorts(cohortRes?.cohorts || cohortRes?.data?.cohorts || []);
    } catch {
      // Optional metadata fallback
    }
  }, []);

  useEffect(() => {
    fetchOrgMetadata();
  }, [fetchOrgMetadata]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number> = {
        page: currentPage,
        limit: 20,
      };
      if (search.trim()) params.search = search.trim();
      if (roleFilter !== 'ALL') params.role = roleFilter;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (approvalFilter !== 'ALL') params.trainerApprovalStatus = approvalFilter;
      if (departmentFilter) params.departmentId = departmentFilter;
      if (cohortFilter) params.cohortId = cohortFilter;

      const res = await api.get<any>('/api/v1/admin/users', { params });
      const userList = res?.items || res?.data?.items || res?.users || res?.data?.users || [];
      setUsers(userList);
      setSummary(res?.summary || res?.data?.summary || null);
      if (res?.pagination || res?.data?.pagination) {
        setPagination(res.pagination || res.data.pagination);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch user directory.');
    } finally {
      setLoading(false);
    }
  }, [currentPage, search, roleFilter, statusFilter, approvalFilter, departmentFilter, cohortFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Handle Account Status Transition
  const handleUpdateStatus = async () => {
    if (!statusTarget) return;

    if (currentAdmin?.id === statusTarget.id && newStatus !== 'ACTIVE') {
      setError('Administrators cannot suspend or deactivate their own active account.');
      setStatusTarget(null);
      return;
    }

    setStatusSubmitting(true);
    setError(null);
    try {
      await api.patch(`/api/v1/admin/users/${statusTarget.id}/status`, {
        status: newStatus,
        reason: statusReason.trim() || undefined,
      });
      setSuccessMsg(`Account status for ${statusTarget.name} updated to ${newStatus}.`);
      setStatusTarget(null);
      setStatusReason('');
      fetchUsers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update account status.');
    } finally {
      setStatusSubmitting(false);
    }
  };

  // Handle Role Assignment
  const handleUpdateRole = async () => {
    if (!roleTarget) return;

    if (currentAdmin?.id === roleTarget.id && newRole !== 'ADMIN') {
      setError('Administrators cannot demote their own administrative role.');
      setRoleTarget(null);
      return;
    }

    setRoleSubmitting(true);
    setError(null);
    try {
      await api.patch(`/api/v1/admin/users/${roleTarget.id}/role`, {
        role: newRole,
      });
      setSuccessMsg(`Role for ${roleTarget.name} successfully updated to ${newRole}.`);
      setRoleTarget(null);
      fetchUsers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update user role.');
    } finally {
      setRoleSubmitting(false);
    }
  };

  // Handle Direct User Creation
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createName.trim() || !createEmail.trim() || !createPassword.trim()) {
      setCreateError('Please complete all required fields.');
      return;
    }
    if (createPassword.length < 8) {
      setCreateError('Password must be at least 8 characters long.');
      return;
    }

    setCreateSubmitting(true);
    setCreateError(null);
    try {
      await api.post('/api/v1/admin/users', {
        name: createName.trim(),
        email: createEmail.trim(),
        password: createPassword,
        role: createRole,
        accountStatus: createStatus,
        ...(createDepartmentId ? { departmentId: createDepartmentId } : {}),
        ...(createRole === 'INSTRUCTOR' ? { trainerApprovalStatus: createTrainerApproval } : {}),
      });
      setSuccessMsg(`User ${createName} (${createRole}) created successfully.`);
      setCreateModalOpen(false);
      setCreateName('');
      setCreateEmail('');
      setCreatePassword('');
      setCreateRole('STUDENT');
      setCreateStatus('ACTIVE');
      setCreateDepartmentId('');
      setCreateTrainerApproval('APPROVED');
      fetchUsers();
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create user account.');
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleUpdateTrainerApproval = async () => {
    if (!approvalTarget) return;
    setApprovalSubmitting(true);
    setError(null);
    try {
      await api.patch(`/api/v1/admin/users/${approvalTarget.id}/trainer-approval`, {
        status: newApprovalStatus,
        note: approvalNote.trim() || undefined,
      });
      setSuccessMsg(`Trainer approval for ${approvalTarget.name} set to ${newApprovalStatus}.`);
      setApprovalTarget(null);
      setApprovalNote('');
      fetchUsers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update trainer approval.');
    } finally {
      setApprovalSubmitting(false);
    }
  };

  const handleBulkSubmit = async () => {
    if (selectedIds.length === 0) return;
    setBulkSubmitting(true);
    setError(null);
    try {
      await api.post('/api/v1/admin/users/bulk', {
        userIds: selectedIds,
        action: bulkAction,
        ...(bulkAction === 'ASSIGN_DEPARTMENT' ? { departmentId: bulkDeptId || null } : {}),
        ...(bulkAction === 'ASSIGN_COHORT' ? { cohortId: bulkCohortId } : {}),
      });
      setSuccessMsg(`Bulk action ${bulkAction} applied to ${selectedIds.length} selected user(s).`);
      setSelectedIds([]);
      fetchUsers();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Bulk action failed.');
    } finally {
      setBulkSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="danger" size="sm" className="bg-rose-950/60 text-rose-200 border-rose-800/40">
              Identity & Access Management
            </Badge>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Platform User Directory</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Audit user accounts, enforce account state transitions, assign roles, and administer platform participants.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => {
            setCreateError(null);
            setCreateModalOpen(true);
          }}
          className="gap-2 self-start sm:self-auto bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
        >
          <UserPlus className="w-4 h-4" />
          Create User Account
        </Button>
      </div>

      {/* Summary KPI Badges */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Users</span>
            <span className="text-lg font-extrabold text-slate-900">{summary.totalCount}</span>
          </div>
          <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-xs">
            <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider block">Students</span>
            <span className="text-lg font-extrabold text-indigo-700">{summary.studentsCount}</span>
          </div>
          <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-xs">
            <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block">Instructors</span>
            <span className="text-lg font-extrabold text-amber-700">{summary.instructorsCount}</span>
          </div>
          <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-xs">
            <span className="text-[10px] font-bold text-rose-500 uppercase tracking-wider block">Administrators</span>
            <span className="text-lg font-extrabold text-rose-700">{summary.adminsCount}</span>
          </div>
          <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-xs">
            <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider block">Active</span>
            <span className="text-lg font-extrabold text-emerald-700">{summary.activeCount}</span>
          </div>
          <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-xs">
            <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block">Suspended</span>
            <span className="text-lg font-extrabold text-amber-700">{summary.suspendedCount}</span>
          </div>
        </div>
      )}

      {error && (
        <Alert variant="danger" title="Operation Alert" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {successMsg && (
        <Alert variant="success" title="Success" onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}

      {/* Filter and Search Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              placeholder="Search by user name or email address..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Role Filter */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
              {(['ALL', 'STUDENT', 'INSTRUCTOR', 'ADMIN'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRoleFilter(r);
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    roleFilter === r
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r === 'ALL' ? 'All Roles' : r}
                </button>
              ))}
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
              {(['ALL', 'ACTIVE', 'SUSPENDED', 'INACTIVE'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setStatusFilter(s);
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    statusFilter === s
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {s === 'ALL' ? 'All Status' : s}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setApprovalFilter((prev) => (prev === 'PENDING' ? 'ALL' : 'PENDING'));
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                approvalFilter === 'PENDING'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              }`}
            >
              Pending Trainers ({summary?.pendingTrainersCount ?? 0})
            </button>

            {departments.length > 0 && (
              <select
                aria-label="Filter by Department"
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs bg-white text-slate-700"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}

            {cohorts.length > 0 && (
              <select
                aria-label="Filter by Cohort"
                value={cohortFilter}
                onChange={(e) => {
                  setCohortFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs bg-white text-slate-700"
              >
                <option value="">All Cohorts</option>
                {cohorts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <Card className="border-indigo-200 bg-indigo-50/60">
          <CardContent className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="font-semibold text-indigo-900">
              {selectedIds.length} user(s) selected for bulk action
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select Bulk Action"
                value={bulkAction}
                onChange={(e) => setBulkAction(e.target.value as any)}
                className="border border-indigo-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 font-medium"
              >
                <option value="ACTIVATE">Activate Accounts</option>
                <option value="SUSPEND">Suspend Accounts</option>
                <option value="DEACTIVATE">Deactivate Accounts</option>
                <option value="APPROVE_TRAINERS">Approve as Trainers</option>
                <option value="ASSIGN_DEPARTMENT">Assign Department</option>
                <option value="ASSIGN_COHORT">Assign to Cohort</option>
              </select>

              {bulkAction === 'ASSIGN_DEPARTMENT' && (
                <select
                  aria-label="Bulk Department Target"
                  value={bulkDeptId}
                  onChange={(e) => setBulkDeptId(e.target.value)}
                  className="border border-indigo-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800"
                >
                  <option value="">Clear Department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              )}

              {bulkAction === 'ASSIGN_COHORT' && (
                <select
                  aria-label="Bulk Cohort Target"
                  value={bulkCohortId}
                  onChange={(e) => setBulkCohortId(e.target.value)}
                  className="border border-indigo-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800"
                >
                  <option value="">Choose Cohort...</option>
                  {cohorts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              <Button
                variant="primary"
                size="xs"
                onClick={handleBulkSubmit}
                disabled={bulkSubmitting || (bulkAction === 'ASSIGN_COHORT' && !bulkCohortId)}
              >
                {bulkSubmitting ? 'Applying...' : 'Apply Bulk Action'}
              </Button>
              <Button variant="ghost" size="xs" onClick={() => setSelectedIds([])}>
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Users Data Table */}
      {loading ? (
        <LoadingSpinner size="lg" message="Loading platform users..." className="py-20" />
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Users className="w-10 h-10 text-slate-400" />}
          title="No Users Found"
          description="No user records matched your current query or role/status filter."
        />
      ) : (
        <Card className="overflow-hidden">
          <Table className="border-0 rounded-none shadow-none">
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">
                  <input
                    type="checkbox"
                    aria-label="Select all users"
                    checked={users.length > 0 && selectedIds.length === users.length}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? users.map((u) => u.id) : [])
                    }
                  />
                </TableHead>
                <SortableTableHead
                  label="User Details"
                  active={sortField === 'name'}
                  direction={sortDir}
                  onSort={() => handleSort('name')}
                />
                <SortableTableHead
                  label="System Role"
                  active={sortField === 'role'}
                  direction={sortDir}
                  onSort={() => handleSort('role')}
                />
                <SortableTableHead
                  label="Account Status"
                  active={sortField === 'accountStatus'}
                  direction={sortDir}
                  onSort={() => handleSort('accountStatus')}
                />
                <TableHead>Activity Count</TableHead>
                <SortableTableHead
                  label="Registered Date"
                  active={sortField === 'createdAt'}
                  direction={sortDir}
                  onSort={() => handleSort('createdAt')}
                />
                <TableHead className="text-right">Administrative Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs">
              {sortedUsers.map((item) => {
                const isCurrent = currentAdmin?.id === item.id;

                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <input
                        type="checkbox"
                        aria-label={`Select ${item.name}`}
                        checked={selectedIds.includes(item.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? [...prev, item.id]
                              : prev.filter((id) => id !== item.id)
                          )
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs shrink-0">
                          {item.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">
                            {item.name}
                            {isCurrent && (
                              <span className="ml-1.5 text-[10px] text-indigo-600 font-semibold bg-indigo-50 px-1.5 py-0.5 rounded">
                                You
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">{item.email}</p>
                          {item.department && (
                            <p className="text-[10px] text-indigo-600 font-medium truncate">
                              {item.department.name}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <Badge
                          variant={
                            item.role === 'ADMIN'
                              ? 'danger'
                              : item.role === 'INSTRUCTOR'
                              ? 'warning'
                              : 'info'
                          }
                          size="sm"
                        >
                          {item.role}
                        </Badge>
                        {(item.role === 'INSTRUCTOR' ||
                          (item.trainerApprovalStatus && item.trainerApprovalStatus !== 'NONE')) && (
                          <Badge
                            variant={
                              item.trainerApprovalStatus === 'PENDING'
                                ? 'warning'
                                : item.trainerApprovalStatus === 'REJECTED'
                                ? 'danger'
                                : 'success'
                            }
                            size="sm"
                            className="text-[10px]"
                          >
                            {item.trainerApprovalStatus || 'APPROVED'}
                          </Badge>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge
                        variant={
                          item.accountStatus === 'ACTIVE'
                            ? 'success'
                            : item.accountStatus === 'SUSPENDED'
                            ? 'danger'
                            : 'outline'
                        }
                        size="sm"
                      >
                        {item.accountStatus}
                      </Badge>
                    </TableCell>

                    <TableCell className="font-mono text-slate-700 tabular-nums">
                      {item.role === 'INSTRUCTOR' ? (
                        <span>{item._count?.authoredCourses ?? 0} Courses authored</span>
                      ) : (
                        <span>{item._count?.enrollments ?? 0} Enrollments</span>
                      )}
                    </TableCell>

                    <TableCell className="text-slate-500 whitespace-nowrap tabular-nums">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Inspect Profile Link */}
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => navigate(`/admin/users/${item.id}`)}
                          title="Inspect Profile & Audit Log"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-500" />
                        </Button>

                        {/* Trainer Approval Button */}
                        {(item.role === 'INSTRUCTOR' || item.trainerApprovalStatus === 'PENDING') && (
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => {
                              setApprovalTarget(item);
                              setNewApprovalStatus(
                                item.trainerApprovalStatus === 'PENDING' ? 'APPROVED' : item.trainerApprovalStatus || 'APPROVED'
                              );
                              setApprovalNote('');
                            }}
                            className="font-semibold text-amber-700 border-amber-200 hover:bg-amber-50"
                          >
                            Approval
                          </Button>
                        )}

                        {/* Role Transition Button */}
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setRoleTarget(item);
                            setNewRole(item.role);
                          }}
                          className="font-semibold"
                          icon={<Shield className="w-3 h-3 text-indigo-600" />}
                        >
                          Role
                        </Button>

                        {/* Status Transition Button */}
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setStatusTarget(item);
                            setNewStatus(item.accountStatus);
                            setStatusReason('');
                          }}
                          className="font-semibold text-slate-700"
                          icon={<Clock className="w-3 h-3 text-slate-500" />}
                        >
                          Status
                        </Button>

                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => setResetPasswordTarget(item)}
                          className="font-semibold text-sky-700 border-sky-200 hover:bg-sky-50"
                          icon={<KeyRound className="w-3 h-3 text-sky-600" />}
                        >
                          Reset PW
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong> ({pagination.total} records)
              </span>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="xs"
                  disabled={pagination.page <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setCurrentPage((p) => p + 1)}
                  className="gap-1"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Account Status Transition Modal */}
      {statusTarget && (
        <Modal
          isOpen={!!statusTarget}
          onClose={() => setStatusTarget(null)}
          title={`Update Account Status: ${statusTarget.name}`}
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <p className="font-semibold text-slate-800">Target User: {statusTarget.name}</p>
              <p className="text-slate-500">{statusTarget.email}</p>
              <p className="text-slate-500 mt-1">Current Status: <strong>{statusTarget.accountStatus}</strong></p>
            </div>

            {newStatus !== 'ACTIVE' && (
              <Alert variant="warning" title="Action Impact">
                Transitioning this account to {newStatus} will immediately revoke active platform login sessions and block authenticated student or instructor capabilities.
              </Alert>
            )}

            <Select
              label="New Account Status"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as AccountStatus)}
              options={[
                { value: 'ACTIVE', label: 'ACTIVE - Standard Access' },
                { value: 'SUSPENDED', label: 'SUSPENDED - Temporary Disciplinary Restriction' },
                { value: 'INACTIVE', label: 'INACTIVE - Account Deactivated' },
              ]}
            />

            <Textarea
              label="Administrative Reason (Logged in Audit Trail)"
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              placeholder="Optional explanation for audit logging..."
              rows={3}
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <Button variant="ghost" size="sm" onClick={() => setStatusTarget(null)}>
                Cancel
              </Button>
              <Button
                variant={newStatus === 'ACTIVE' ? 'primary' : 'danger'}
                size="sm"
                onClick={handleUpdateStatus}
                disabled={statusSubmitting}
              >
                {statusSubmitting ? 'Updating...' : `Confirm ${newStatus} Status`}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Role Assignment Modal */}
      {roleTarget && (
        <Modal
          isOpen={!!roleTarget}
          onClose={() => setRoleTarget(null)}
          title={`Assign Platform Role: ${roleTarget.name}`}
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <p className="font-semibold text-slate-800">Target User: {roleTarget.name}</p>
              <p className="text-slate-500">{roleTarget.email}</p>
              <p className="text-slate-500 mt-1">Current Role: <strong>{roleTarget.role}</strong></p>
            </div>

            {newRole === 'ADMIN' && (
              <Alert variant="danger" title="Privileged Role Warning">
                Assigning the <strong>ADMIN</strong> role grants full governance permissions, including user deactivation, system health inspection, and programme deletion rights.
              </Alert>
            )}

            <Select
              label="Target Role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as Role)}
              options={[
                { value: 'STUDENT', label: 'STUDENT - Course Learner' },
                { value: 'INSTRUCTOR', label: 'INSTRUCTOR - Trainer / Course Author' },
                { value: 'ADMIN', label: 'ADMIN - Platform Administrator' },
              ]}
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <Button variant="ghost" size="sm" onClick={() => setRoleTarget(null)}>
                Cancel
              </Button>
              <Button
                variant={newRole === 'ADMIN' ? 'danger' : 'primary'}
                size="sm"
                onClick={handleUpdateRole}
                disabled={roleSubmitting}
              >
                {roleSubmitting ? 'Updating Role...' : `Assign ${newRole} Role`}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Direct User Creation Modal */}
      {createModalOpen && (
        <Modal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          title="Create New Platform User"
        >
          <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
            {createError && (
              <Alert variant="danger" title="Validation Error">
                {createError}
              </Alert>
            )}

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Full Legal Name *</label>
              <Input
                type="text"
                placeholder="e.g. Dr. Arthur Pendelton"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Email Address *</label>
              <Input
                type="email"
                placeholder="e.g. arthur@tgl.local"
                value={createEmail}
                onChange={(e) => setCreateEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Initial Password * (min 8 chars)</label>
              <Input
                type="password"
                placeholder="••••••••••••"
                value={createPassword}
                onChange={(e) => setCreatePassword(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Role"
                required
                value={createRole}
                onChange={(e) => setCreateRole(e.target.value as Role)}
                options={[
                  { value: 'STUDENT', label: 'STUDENT' },
                  { value: 'INSTRUCTOR', label: 'INSTRUCTOR' },
                  { value: 'ADMIN', label: 'ADMIN' },
                ]}
              />

              <Select
                label="Initial Status"
                required
                value={createStatus}
                onChange={(e) => setCreateStatus(e.target.value as AccountStatus)}
                options={[
                  { value: 'ACTIVE', label: 'ACTIVE' },
                  { value: 'SUSPENDED', label: 'SUSPENDED' },
                  { value: 'INACTIVE', label: 'INACTIVE' },
                ]}
              />
            </div>

            {departments.length > 0 && (
              <Select
                label="Department (Optional)"
                value={createDepartmentId}
                onChange={(e) => setCreateDepartmentId(e.target.value)}
                options={[
                  { value: '', label: 'Unassigned' },
                  ...departments.map((d) => ({ value: d.id, label: d.name })),
                ]}
              />
            )}

            {createRole === 'INSTRUCTOR' && (
              <Select
                label="Trainer Approval Status"
                value={createTrainerApproval}
                onChange={(e) => setCreateTrainerApproval(e.target.value as TrainerApprovalStatus)}
                options={[
                  { value: 'APPROVED', label: 'APPROVED - Ready to author courses' },
                  { value: 'PENDING', label: 'PENDING - Require approval before authoring' },
                ]}
              />
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <Button type="button" variant="ghost" size="sm" onClick={() => setCreateModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={createSubmitting}>
                {createSubmitting ? 'Creating...' : 'Create Account'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Trainer Approval Modal */}
      {approvalTarget && (
        <Modal
          isOpen={!!approvalTarget}
          onClose={() => setApprovalTarget(null)}
          title={`Trainer Approval: ${approvalTarget.name}`}
        >
          <div className="space-y-4 text-xs">
            <Select
              label="Approval Status"
              value={newApprovalStatus}
              onChange={(e) => setNewApprovalStatus(e.target.value as TrainerApprovalStatus)}
              options={[
                { value: 'APPROVED', label: 'APPROVED - Grant trainer authoring & programme access' },
                { value: 'PENDING', label: 'PENDING - Hold in approval queue' },
                { value: 'REJECTED', label: 'REJECTED - Block instructor authoring privileges' },
              ]}
            />
            <Textarea
              label="Review Note"
              value={approvalNote}
              onChange={(e) => setApprovalNote(e.target.value)}
              placeholder="Optional verification note..."
              rows={3}
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button variant="ghost" size="sm" onClick={() => setApprovalTarget(null)}>
                Cancel
              </Button>
              <Button
                variant={newApprovalStatus === 'REJECTED' ? 'danger' : 'primary'}
                size="sm"
                onClick={handleUpdateTrainerApproval}
                disabled={approvalSubmitting}
              >
                {approvalSubmitting ? 'Saving...' : `Confirm ${newApprovalStatus}`}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      <AdminResetPasswordModal
        targetUser={resetPasswordTarget}
        isOpen={Boolean(resetPasswordTarget)}
        onClose={() => setResetPasswordTarget(null)}
        onSuccess={(msg) => setSuccessMsg(msg)}
      />
    </div>
  );
};
