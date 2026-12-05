import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import {
  AdminUserItem,
  CohortItem,
  CohortStatus,
  CohortType,
  DepartmentItem,
  OrganizationProfile,
  Programme,
} from '../../types/lms';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  LoadingSpinner,
  Modal,
  Select,
  Tabs,
  Textarea,
} from '../../components/ui';
import {
  Building2,
  Edit,
  FolderTree,
  PlusCircle,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';

type OrgTab = 'profile' | 'departments' | 'cohorts';

export const OrganizationAdminPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<OrgTab>('cohorts');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [organization, setOrganization] = useState<OrganizationProfile | null>(null);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [cohorts, setCohorts] = useState<CohortItem[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [trainersSummary, setTrainersSummary] = useState({ approved: 0, pending: 0, rejected: 0 });

  // Organization form
  const [orgName, setOrgName] = useState('');
  const [orgCode, setOrgCode] = useState('');
  const [orgEmail, setOrgEmail] = useState('');
  const [orgPhone, setOrgPhone] = useState('');
  const [orgWebsite, setOrgWebsite] = useState('');
  const [orgAddress, setOrgAddress] = useState('');
  const [orgTimezone, setOrgTimezone] = useState('Asia/Kolkata');
  const [orgDesc, setOrgDesc] = useState('');
  const [orgSaving, setOrgSaving] = useState(false);

  // Department Modal
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentItem | null>(null);
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptActive, setDeptActive] = useState(true);
  const [deptSaving, setDeptSaving] = useState(false);

  // Cohort Modal
  const [cohortModalOpen, setCohortModalOpen] = useState(false);
  const [editingCohort, setEditingCohort] = useState<CohortItem | null>(null);
  const [cohortName, setCohortName] = useState('');
  const [cohortCode, setCohortCode] = useState('');
  const [cohortType, setCohortType] = useState<CohortType>('COHORT');
  const [cohortStatus, setCohortStatus] = useState<CohortStatus>('ACTIVE');
  const [cohortProgrammeId, setCohortProgrammeId] = useState('');
  const [cohortDeptId, setCohortDeptId] = useState('');
  const [cohortTrainerId, setCohortTrainerId] = useState('');
  const [cohortMaxCap, setCohortMaxCap] = useState('');
  const [cohortDesc, setCohortDesc] = useState('');
  const [cohortSaving, setCohortSaving] = useState(false);

  // Cohort Members Modal
  const [membersCohort, setMembersCohort] = useState<CohortItem | null>(null);
  const [membersLoading, setMembersLoading] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [membersSaving, setMembersSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [orgRes, progRes, userRes] = await Promise.all([
        api.get<any>('/api/v1/admin/organization'),
        api.get<any>('/api/v1/programmes').catch(() => ({ programmes: [] })),
        api.get<any>('/api/v1/admin/users', { params: { limit: 100 } }).catch(() => ({ items: [] })),
      ]);

      const orgData = orgRes?.data || orgRes;
      const profile: OrganizationProfile | null = orgData?.organization || null;
      setOrganization(profile);
      if (profile) {
        setOrgName(profile.name || '');
        setOrgCode(profile.code || '');
        setOrgEmail(profile.contactEmail || '');
        setOrgPhone(profile.contactPhone || '');
        setOrgWebsite(profile.website || '');
        setOrgAddress(profile.address || '');
        setOrgTimezone(profile.timezone || 'Asia/Kolkata');
        setOrgDesc(profile.description || '');
      }

      setDepartments(orgData?.departments || []);
      setCohorts(orgData?.cohorts || []);
      if (orgData?.trainersSummary) {
        setTrainersSummary(orgData.trainersSummary);
      }

      const progData = progRes?.programmes || progRes?.data?.programmes || [];
      setProgrammes(Array.isArray(progData) ? progData : []);

      const userData = userRes?.items || userRes?.data?.items || [];
      setUsers(Array.isArray(userData) ? userData : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load organization structure.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrgSaving(true);
    setError(null);
    try {
      await api.patch('/api/v1/admin/organization', {
        name: orgName.trim(),
        code: orgCode.trim() || null,
        contactEmail: orgEmail.trim() || null,
        contactPhone: orgPhone.trim() || null,
        website: orgWebsite.trim() || null,
        address: orgAddress.trim() || null,
        timezone: orgTimezone.trim() || 'Asia/Kolkata',
        description: orgDesc.trim() || null,
      });
      setSuccessMsg('Organization profile saved.');
      loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update organization profile.');
    } finally {
      setOrgSaving(false);
    }
  };

  const openCreateDept = () => {
    setEditingDept(null);
    setDeptName('');
    setDeptCode('');
    setDeptDesc('');
    setDeptActive(true);
    setDeptModalOpen(true);
  };

  const openEditDept = (dept: DepartmentItem) => {
    setEditingDept(dept);
    setDeptName(dept.name);
    setDeptCode(dept.code || '');
    setDeptDesc(dept.description || '');
    setDeptActive(dept.isActive);
    setDeptModalOpen(true);
  };

  const handleSaveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeptSaving(true);
    setError(null);
    try {
      const payload = {
        name: deptName.trim(),
        code: deptCode.trim() || null,
        description: deptDesc.trim() || null,
        isActive: deptActive,
      };
      if (editingDept) {
        await api.patch(`/api/v1/admin/departments/${editingDept.id}`, payload);
        setSuccessMsg(`Department "${deptName}" updated.`);
      } else {
        await api.post('/api/v1/admin/departments', payload);
        setSuccessMsg(`Department "${deptName}" created.`);
      }
      setDeptModalOpen(false);
      loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save department.');
    } finally {
      setDeptSaving(false);
    }
  };

  const handleDeleteDept = async (dept: DepartmentItem) => {
    setError(null);
    try {
      await api.delete(`/api/v1/admin/departments/${dept.id}`);
      setSuccessMsg(`Department "${dept.name}" deleted.`);
      loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete department.');
    }
  };

  const openCreateCohort = () => {
    setEditingCohort(null);
    setCohortName('');
    setCohortCode('');
    setCohortType('COHORT');
    setCohortStatus('ACTIVE');
    setCohortProgrammeId('');
    setCohortDeptId('');
    setCohortTrainerId('');
    setCohortMaxCap('');
    setCohortDesc('');
    setCohortModalOpen(true);
  };

  const openEditCohort = (c: CohortItem) => {
    setEditingCohort(c);
    setCohortName(c.name);
    setCohortCode(c.code || '');
    setCohortType(c.cohortType);
    setCohortStatus(c.status);
    setCohortProgrammeId(c.programmeId || '');
    setCohortDeptId(c.departmentId || '');
    setCohortTrainerId(c.leadTrainerId || '');
    setCohortMaxCap(c.maxCapacity ? String(c.maxCapacity) : '');
    setCohortDesc(c.description || '');
    setCohortModalOpen(true);
  };

  const handleSaveCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    setCohortSaving(true);
    setError(null);
    try {
      const payload = {
        name: cohortName.trim(),
        code: cohortCode.trim() || null,
        cohortType,
        status: cohortStatus,
        programmeId: cohortProgrammeId || null,
        departmentId: cohortDeptId || null,
        leadTrainerId: cohortTrainerId || null,
        maxCapacity: cohortMaxCap ? Number(cohortMaxCap) : null,
        description: cohortDesc.trim() || null,
      };
      if (editingCohort) {
        await api.patch(`/api/v1/admin/cohorts/${editingCohort.id}`, payload);
        setSuccessMsg(`Training group "${cohortName}" updated.`);
      } else {
        await api.post('/api/v1/admin/cohorts', payload);
        setSuccessMsg(`Training group "${cohortName}" created.`);
      }
      setCohortModalOpen(false);
      loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save cohort.');
    } finally {
      setCohortSaving(false);
    }
  };

  const handleDeleteCohort = async (c: CohortItem) => {
    setError(null);
    try {
      await api.delete(`/api/v1/admin/cohorts/${c.id}`);
      setSuccessMsg(`Training group "${c.name}" deleted.`);
      loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete cohort.');
    }
  };

  const openCohortMembers = async (cohort: CohortItem) => {
    setMembersCohort(cohort);
    setSelectedUserIds([]);
    setMembersLoading(true);
    try {
      const res = await api.get<any>(`/api/v1/admin/cohorts/${cohort.id}`);
      const detail: CohortItem = res?.cohort || res?.data?.cohort || cohort;
      setMembersCohort(detail);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load cohort roster.');
    } finally {
      setMembersLoading(false);
    }
  };

  const handleAssignSelectedMembers = async () => {
    if (!membersCohort || selectedUserIds.length === 0) return;
    setMembersSaving(true);
    setError(null);
    try {
      await api.post(`/api/v1/admin/cohorts/${membersCohort.id}/members`, {
        userIds: selectedUserIds,
        status: 'ACTIVE',
      });
      setSuccessMsg(`Assigned ${selectedUserIds.length} learner(s) to ${membersCohort.name}.`);
      setSelectedUserIds([]);
      await openCohortMembers(membersCohort);
      loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to assign cohort members.');
    } finally {
      setMembersSaving(false);
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (!membersCohort) return;
    setError(null);
    try {
      await api.delete(`/api/v1/admin/cohorts/${membersCohort.id}/members/${userId}`);
      setSuccessMsg('Member removed from cohort.');
      await openCohortMembers(membersCohort);
      loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to remove cohort member.');
    }
  };

  const instructors = users.filter((u) => u.role === 'INSTRUCTOR' || u.role === 'ADMIN');
  const existingMemberSet = new Set((membersCohort?.members || []).map((m) => m.userId));
  const candidateLearners = users.filter((u) => !existingMemberSet.has(u.id));

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading organization, departments & cohorts..." className="py-24" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Organization, Departments &amp; Cohorts
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Configure your training institute profile, academic departments, batches, and cohort rosters.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={openCreateDept} className="gap-1.5">
            <FolderTree className="w-4 h-4" />
            New Department
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={openCreateCohort}
            className="gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            <PlusCircle className="w-4 h-4" />
            New Cohort / Batch
          </Button>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Institute</span>
          <span className="text-sm font-bold text-slate-900 truncate block mt-0.5">
            {organization?.name || 'Default Institute'}
          </span>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <span className="text-[11px] font-bold text-indigo-500 uppercase tracking-wider block">Departments</span>
          <span className="text-xl font-extrabold text-indigo-700">{departments.length}</span>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <span className="text-[11px] font-bold text-emerald-500 uppercase tracking-wider block">
            Cohorts &amp; Batches
          </span>
          <span className="text-xl font-extrabold text-emerald-700">{cohorts.length}</span>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
          <span className="text-[11px] font-bold text-amber-500 uppercase tracking-wider block">
            Pending Trainers
          </span>
          <span className="text-xl font-extrabold text-amber-700">{trainersSummary.pending}</span>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Organization Administration Alert" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {successMsg && (
        <Alert variant="success" title="Saved" onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}

      <Tabs
        activeTab={activeTab}
        onChange={(tab) => setActiveTab(tab as OrgTab)}
        tabs={[
          { id: 'cohorts', label: 'Cohorts, Batches & Groups', badge: cohorts.length, icon: <Users className="w-4 h-4" /> },
          { id: 'departments', label: 'Departments', badge: departments.length, icon: <FolderTree className="w-4 h-4" /> },
          { id: 'profile', label: 'Organization Profile', icon: <Building2 className="w-4 h-4" /> },
        ]}
      />

      {activeTab === 'cohorts' && (
        cohorts.length === 0 ? (
          <EmptyState
            icon={<Users className="w-10 h-10 text-slate-400" />}
            title="No Cohorts or Training Batches"
            description="Create a cohort, batch, or training group to assign learners and lead trainers."
            actionLabel="Create Cohort"
            onAction={openCreateCohort}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {cohorts.map((c) => (
              <Card key={c.id} className="flex flex-col justify-between">
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={c.status === 'ACTIVE' ? 'success' : 'outline'} size="sm">
                      {c.status}
                    </Badge>
                    <Badge variant="info" size="sm" className="font-mono text-[10px]">
                      {c.cohortType.replace('_', ' ')}
                    </Badge>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-slate-900">{c.name}</h2>
                    {c.code && <p className="text-[11px] font-mono text-slate-400">Code: {c.code}</p>}
                    {c.description && <p className="text-xs text-slate-500 mt-1 line-clamp-2">{c.description}</p>}
                  </div>

                  <div className="space-y-1 pt-2 border-t border-slate-100 text-xs text-slate-600">
                    {c.programme && (
                      <p className="truncate">
                        Programme: <strong className="text-slate-800">{c.programme.title}</strong>
                      </p>
                    )}
                    {c.department && (
                      <p className="truncate">
                        Department: <strong className="text-slate-800">{c.department.name}</strong>
                      </p>
                    )}
                    {c.leadTrainer && (
                      <p className="truncate">
                        Lead Trainer: <strong className="text-slate-800">{c.leadTrainer.name}</strong>
                      </p>
                    )}
                    <p>
                      Members: <strong>{c._count?.members ?? 0}</strong>
                      {c.maxCapacity ? ` / ${c.maxCapacity}` : ''}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => openCohortMembers(c)}
                    className="gap-1 font-semibold text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Roster ({c._count?.members ?? 0})
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="xs" onClick={() => openEditCohort(c)} aria-label={`Edit ${c.name}`}>
                      <Edit className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleDeleteCohort(c)}
                      className="text-rose-600 hover:bg-rose-50"
                      aria-label={`Delete ${c.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {activeTab === 'departments' && (
        departments.length === 0 ? (
          <EmptyState
            icon={<FolderTree className="w-10 h-10 text-slate-400" />}
            title="No Departments Configured"
            description="Add academic or functional departments to organize trainers, learners, and programmes."
            actionLabel="Create Department"
            onAction={openCreateDept}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {departments.map((d) => (
              <Card key={d.id}>
                <CardContent className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">{d.name}</h2>
                      {d.code && (
                        <Badge variant="outline" size="sm" className="font-mono text-[10px]">
                          {d.code}
                        </Badge>
                      )}
                      <Badge variant={d.isActive ? 'success' : 'outline'} size="sm">
                        {d.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </Badge>
                    </div>
                    {d.description && <p className="text-xs text-slate-500">{d.description}</p>}
                    <div className="flex items-center gap-4 pt-1 text-xs text-slate-600">
                      <span><strong>{d._count?.users ?? 0}</strong> Users</span>
                      <span><strong>{d._count?.programmes ?? 0}</strong> Programmes</span>
                      <span><strong>{d._count?.cohorts ?? 0}</strong> Cohorts</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button variant="outline" size="xs" onClick={() => openEditDept(d)} aria-label={`Edit ${d.name}`}>
                      <Edit className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleDeleteDept(d)}
                      className="text-rose-600 hover:bg-rose-50"
                      aria-label={`Delete ${d.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      )}

      {activeTab === 'profile' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Institute / Organization Profile</CardTitle>
            <CardDescription>
              Single-institute deployment scoped with additive departments and training cohorts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveOrg} className="space-y-4 text-xs max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Organization Name *</label>
                  <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Institute Code</label>
                  <Input value={orgCode} onChange={(e) => setOrgCode(e.target.value)} placeholder="e.g. TGL" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Contact Email</label>
                  <Input type="email" value={orgEmail} onChange={(e) => setOrgEmail(e.target.value)} />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Contact Phone</label>
                  <Input value={orgPhone} onChange={(e) => setOrgPhone(e.target.value)} />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Website</label>
                  <Input value={orgWebsite} onChange={(e) => setOrgWebsite(e.target.value)} />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Timezone</label>
                  <Input value={orgTimezone} onChange={(e) => setOrgTimezone(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Address</label>
                <Input value={orgAddress} onChange={(e) => setOrgAddress(e.target.value)} />
              </div>
              <Textarea
                label="Description"
                rows={3}
                value={orgDesc}
                onChange={(e) => setOrgDesc(e.target.value)}
              />
              <Button type="submit" variant="primary" size="sm" disabled={orgSaving}>
                {orgSaving ? 'Saving Profile...' : 'Save Organization Profile'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Department Modal */}
      {deptModalOpen && (
        <Modal
          isOpen={deptModalOpen}
          onClose={() => setDeptModalOpen(false)}
          title={editingDept ? `Edit Department: ${editingDept.name}` : 'Create Department'}
        >
          <form onSubmit={handleSaveDept} className="space-y-4 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Department Name *</label>
              <Input value={deptName} onChange={(e) => setDeptName(e.target.value)} required />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Department Code</label>
                <Input value={deptCode} onChange={(e) => setDeptCode(e.target.value)} placeholder="e.g. DEPT-EMP" />
              </div>
              <Select
                label="Status"
                value={deptActive ? 'ACTIVE' : 'INACTIVE'}
                onChange={(e) => setDeptActive(e.target.value === 'ACTIVE')}
                options={[
                  { value: 'ACTIVE', label: 'ACTIVE' },
                  { value: 'INACTIVE', label: 'INACTIVE' },
                ]}
              />
            </div>
            <Textarea
              label="Description"
              rows={3}
              value={deptDesc}
              onChange={(e) => setDeptDesc(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button type="button" variant="ghost" size="sm" onClick={() => setDeptModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={deptSaving}>
                {deptSaving ? 'Saving...' : 'Save Department'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Cohort Modal */}
      {cohortModalOpen && (
        <Modal
          isOpen={cohortModalOpen}
          onClose={() => setCohortModalOpen(false)}
          title={editingCohort ? `Edit Training Group: ${editingCohort.name}` : 'Create Cohort / Batch'}
        >
          <form onSubmit={handleSaveCohort} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Cohort Name *</label>
                <Input value={cohortName} onChange={(e) => setCohortName(e.target.value)} required />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Batch Code</label>
                <Input value={cohortCode} onChange={(e) => setCohortCode(e.target.value)} placeholder="e.g. BATCH-2026-B" />
              </div>
              <Select
                label="Group Type"
                value={cohortType}
                onChange={(e) => setCohortType(e.target.value as CohortType)}
                options={[
                  { value: 'COHORT', label: 'Cohort' },
                  { value: 'BATCH', label: 'Batch' },
                  { value: 'TRAINING_GROUP', label: 'Training Group' },
                ]}
              />
              <Select
                label="Status"
                value={cohortStatus}
                onChange={(e) => setCohortStatus(e.target.value as CohortStatus)}
                options={[
                  { value: 'PLANNED', label: 'PLANNED' },
                  { value: 'ACTIVE', label: 'ACTIVE' },
                  { value: 'COMPLETED', label: 'COMPLETED' },
                  { value: 'ARCHIVED', label: 'ARCHIVED' },
                ]}
              />
              <Select
                label="Linked Programme"
                value={cohortProgrammeId}
                onChange={(e) => setCohortProgrammeId(e.target.value)}
                options={[
                  { value: '', label: 'None (Standalone)' },
                  ...programmes.map((p) => ({ value: p.id, label: p.title })),
                ]}
              />
              <Select
                label="Department"
                value={cohortDeptId}
                onChange={(e) => setCohortDeptId(e.target.value)}
                options={[
                  { value: '', label: 'Unassigned' },
                  ...departments.map((d) => ({ value: d.id, label: d.name })),
                ]}
              />
              <Select
                label="Lead Trainer"
                value={cohortTrainerId}
                onChange={(e) => setCohortTrainerId(e.target.value)}
                options={[
                  { value: '', label: 'Unassigned' },
                  ...instructors.map((i) => ({ value: i.id, label: `${i.name} (${i.role})` })),
                ]}
              />
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Max Capacity</label>
                <Input
                  type="number"
                  min={1}
                  value={cohortMaxCap}
                  onChange={(e) => setCohortMaxCap(e.target.value)}
                  placeholder="Optional limit"
                />
              </div>
            </div>
            <Textarea
              label="Description"
              rows={2}
              value={cohortDesc}
              onChange={(e) => setCohortDesc(e.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button type="button" variant="ghost" size="sm" onClick={() => setCohortModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={cohortSaving}>
                {cohortSaving ? 'Saving...' : 'Save Cohort'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Cohort Members Modal */}
      {membersCohort && (
        <Modal
          isOpen={!!membersCohort}
          onClose={() => setMembersCohort(null)}
          title={`Cohort Roster: ${membersCohort.name}`}
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <p className="font-bold text-slate-800">Assign Students / Users to Cohort</p>
              <div className="max-h-40 overflow-y-auto space-y-1 border border-slate-200 bg-white rounded p-2">
                {candidateLearners.length === 0 ? (
                  <p className="text-slate-400 italic">All loaded users are already in this cohort.</p>
                ) : (
                  candidateLearners.map((u) => (
                    <label key={u.id} className="flex items-center gap-2 py-1 px-1 hover:bg-slate-50 rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedUserIds.includes(u.id)}
                        onChange={(e) =>
                          setSelectedUserIds((prev) =>
                            e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
                          )
                        }
                      />
                      <span className="font-medium text-slate-800">{u.name}</span>
                      <span className="text-slate-400">({u.email})</span>
                      <Badge variant="outline" size="sm" className="ml-auto text-[10px]">
                        {u.role}
                      </Badge>
                    </label>
                  ))
                )}
              </div>
              <Button
                variant="primary"
                size="xs"
                onClick={handleAssignSelectedMembers}
                disabled={membersSaving || selectedUserIds.length === 0}
              >
                {membersSaving ? 'Assigning...' : `Assign Selected (${selectedUserIds.length})`}
              </Button>
            </div>

            <div>
              <p className="font-bold text-slate-800 mb-2">
                Current Roster ({membersCohort.members?.length ?? membersCohort._count?.members ?? 0})
              </p>
              {membersLoading ? (
                <LoadingSpinner size="sm" message="Loading members..." />
              ) : membersCohort.members && membersCohort.members.length > 0 ? (
                <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto border border-slate-200 rounded-lg">
                  {membersCohort.members.map((m) => (
                    <div key={m.id} className="p-2.5 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-900">{m.user.name}</p>
                        <p className="text-[11px] text-slate-400">{m.user.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="info" size="sm">{m.status}</Badge>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => handleRemoveMember(m.userId)}
                          className="text-rose-600 hover:bg-rose-50"
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 italic">No members assigned yet.</p>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
