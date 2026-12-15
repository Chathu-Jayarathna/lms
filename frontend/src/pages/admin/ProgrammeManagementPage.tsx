import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import {
  AdminUserItem,
  Course,
  DepartmentItem,
  Programme,
  ProgrammeStatus,
  ProgrammeTrainerItem,
  ProgrammeType,
  TrainerAssignmentRole,
} from '../../types/lms';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Input,
  Select,
  Textarea,
  Alert,
  LoadingSpinner,
  EmptyState,
  Modal,
  DonutChart,
} from '../../components/ui';
import {
  Layers,
  PlusCircle,
  Search,
  Edit,
  Trash2,
  BookOpen,
  Users,
  Award,
  Archive,
  Eye,
  CheckCircle,
  PauseCircle,
  Link2,
} from 'lucide-react';
import {
  CompetencyMappingModal,
  CompetencyMappingTarget,
} from '../../components/competency/CompetencyMappingModal';

const POSTER_CATEGORIES = ['Cloud & AI Platforms', 'AI Business Solutions', 'Security'];
const POSTER_LEVELS = ['Fundamentals', 'Role-based', 'Specialty', 'Business'];

export const ProgrammeManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [approvedTrainers, setApprovedTrainers] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ProgrammeStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ProgrammeType>('ALL');

  // Add/Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProg, setEditingProg] = useState<Programme | null>(null);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [progType, setProgType] = useState<ProgrammeType>('PROFESSIONAL');
  const [certCategory, setCertCategory] = useState('');
  const [certLevel, setCertLevel] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [learningObjectivesText, setLearningObjectivesText] = useState('');
  const [skillsCoveredText, setSkillsCoveredText] = useState('');
  const [prerequisitesSummary, setPrerequisitesSummary] = useState('');
  const [estimatedDurationHours, setEstimatedDurationHours] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [status, setStatus] = useState<ProgrammeStatus>('ACTIVE');
  const [departmentId, setDepartmentId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Assign Courses Modal State
  const [courseModalProg, setCourseModalProg] = useState<Programme | null>(null);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [courseSearch, setCourseSearch] = useState('');
  const [courseSaving, setCourseSaving] = useState(false);

  // Trainer Assignment Modal State
  const [trainerModalProg, setTrainerModalProg] = useState<Programme | null>(null);
  const [progTrainers, setProgTrainers] = useState<ProgrammeTrainerItem[]>([]);
  const [mappingTarget, setMappingTarget] = useState<CompetencyMappingTarget | null>(null);
  const [selectedTrainerId, setSelectedTrainerId] = useState('');
  const [assignmentRole, setAssignmentRole] = useState<TrainerAssignmentRole>('LEAD_TRAINER');
  const [trainerSaving, setTrainerSaving] = useState(false);

  // Archive & Delete Modals
  const [archiveTarget, setArchiveTarget] = useState<Programme | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Programme | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchProgrammes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, deptRes, trainerRes, courseRes] = await Promise.all([
        api.get<any>('/api/v1/programmes', { params: { limit: 100 } }),
        api.get<any>('/api/v1/admin/departments').catch(() => ({ departments: [] })),
        api.get<any>('/api/v1/admin/users', { params: { role: 'INSTRUCTOR', limit: 100 } }).catch(() => ({ items: [] })),
        api.get<any>('/api/v1/courses', { params: { limit: 100 } }).catch(() => ({ items: [] })),
      ]);
      const list: Programme[] = Array.isArray(res) ? res : res?.programmes || res?.data?.programmes || res?.data || [];
      setProgrammes(list);
      const deptList = deptRes?.departments || deptRes?.data?.departments || [];
      setDepartments(Array.isArray(deptList) ? deptList : []);
      const trainerList: AdminUserItem[] = trainerRes?.items || trainerRes?.data?.items || [];
      setApprovedTrainers(
        Array.isArray(trainerList)
          ? trainerList.filter((t) => t.trainerApprovalStatus !== 'PENDING' && t.trainerApprovalStatus !== 'REJECTED')
          : []
      );
      const courseList: Course[] =
        courseRes?.items || courseRes?.data?.items || courseRes?.courses || courseRes?.data?.courses || [];
      setAllCourses(Array.isArray(courseList) ? courseList : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch training programmes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProgrammes();
  }, [fetchProgrammes]);

  const handleOpenCreate = () => {
    setEditingProg(null);
    setCode('');
    setTitle('');
    setShortDescription('');
    setDescription('');
    setProgType('PROFESSIONAL');
    setCertCategory('Cloud & AI Platforms');
    setCertLevel('Fundamentals');
    setTargetRole('');
    setLearningObjectivesText('');
    setSkillsCoveredText('');
    setPrerequisitesSummary('');
    setEstimatedDurationHours('');
    setDisplayOrder(String(programmes.length + 1));
    setStatus('ACTIVE');
    setDepartmentId('');
    setFormError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (prog: Programme) => {
    setEditingProg(prog);
    setCode(prog.code || '');
    setTitle(prog.title);
    setShortDescription(prog.shortDescription || '');
    setDescription(prog.description);
    setProgType(prog.programmeType);
    setCertCategory(prog.certificationCategory || '');
    setCertLevel(prog.certificationLevel || '');
    setTargetRole(prog.targetRole || '');
    setLearningObjectivesText((prog.learningObjectives || []).join('\n'));
    setSkillsCoveredText((prog.skillsCovered || []).join(', '));
    setPrerequisitesSummary(prog.prerequisitesSummary || '');
    setEstimatedDurationHours(prog.estimatedDurationHours ? String(prog.estimatedDurationHours) : '');
    setDisplayOrder(String(prog.displayOrder ?? 0));
    setStatus(prog.status);
    setDepartmentId(prog.departmentId || '');
    setFormError(null);
    setModalOpen(true);
  };

  const openCourseModal = async (prog: Programme) => {
    setCourseModalProg(prog);
    setCourseSearch('');
    const prelinked = allCourses.filter((c) => c.programmeId === prog.id).map((c) => c.id);
    setSelectedCourseIds(prelinked);
    try {
      const res = await api.get<any>(`/api/v1/programmes/${prog.id}`);
      const detail = res?.data?.programme || res?.programme || res;
      if (Array.isArray(detail?.courses)) {
        setSelectedCourseIds(detail.courses.map((c: Course) => c.id));
      }
    } catch {
      // Keep cached selection
    }
  };

  const handleToggleCourseSelection = (courseId: string) => {
    setSelectedCourseIds((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  const handleSaveAssignedCourses = async () => {
    if (!courseModalProg) return;
    setCourseSaving(true);
    setError(null);
    try {
      await api.put(`/api/v1/programmes/${courseModalProg.id}/courses`, {
        courseIds: selectedCourseIds,
        mode: 'REPLACE',
      });
      setSuccessMsg(`Updated course assignments (${selectedCourseIds.length} courses) for "${courseModalProg.title}".`);
      setCourseModalProg(null);
      fetchProgrammes();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to assign courses.');
    } finally {
      setCourseSaving(false);
    }
  };

  const openTrainerModal = async (prog: Programme) => {
    setTrainerModalProg(prog);
    setSelectedTrainerId('');
    setAssignmentRole('LEAD_TRAINER');
    setProgTrainers(prog.trainerAssignments || []);
    try {
      const res = await api.get<any>(`/api/v1/admin/programmes/${prog.id}/trainers`);
      const list = res?.assignments || res?.data?.assignments || [];
      setProgTrainers(Array.isArray(list) ? list : []);
    } catch {
      // Keep existing cached list if fetch unavailable
    }
  };

  const handleAssignTrainer = async () => {
    if (!trainerModalProg || !selectedTrainerId) return;
    setTrainerSaving(true);
    setError(null);
    try {
      await api.post(`/api/v1/admin/programmes/${trainerModalProg.id}/trainers`, {
        trainerId: selectedTrainerId,
        assignmentRole,
      });
      setSuccessMsg(`Trainer assigned to "${trainerModalProg.title}".`);
      setSelectedTrainerId('');
      await openTrainerModal(trainerModalProg);
      fetchProgrammes();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to assign trainer to programme.');
    } finally {
      setTrainerSaving(false);
    }
  };

  const handleRemoveTrainer = async (trainerId: string) => {
    if (!trainerModalProg) return;
    setError(null);
    try {
      await api.delete(`/api/v1/admin/programmes/${trainerModalProg.id}/trainers/${trainerId}`);
      setSuccessMsg(`Trainer unassigned from "${trainerModalProg.title}".`);
      await openTrainerModal(trainerModalProg);
      fetchProgrammes();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to unassign trainer.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || title.trim().length < 3) {
      setFormError('Programme title must be at least 3 characters.');
      return;
    }
    if (!description.trim() || description.trim().length < 10) {
      setFormError('Detailed description must be at least 10 characters.');
      return;
    }

    const learningObjectives = learningObjectivesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const skillsCovered = skillsCoveredText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Record<string, unknown> = {
      title: title.trim(),
      shortDescription: shortDescription.trim() || null,
      description: description.trim(),
      programmeType: progType,
      certificationCategory: certCategory.trim() || null,
      certificationLevel: certLevel.trim() || null,
      targetRole: targetRole.trim() || null,
      learningObjectives,
      skillsCovered,
      prerequisitesSummary: prerequisitesSummary.trim() || null,
      estimatedDurationHours: estimatedDurationHours ? Number(estimatedDurationHours) : null,
      displayOrder: Number(displayOrder) || 0,
      status,
      departmentId: departmentId || null,
    };

    if (code.trim()) {
      payload.code = code.trim();
    } else if (editingProg) {
      payload.code = null;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (editingProg) {
        await api.patch(`/api/v1/programmes/${editingProg.id}`, payload);
        setSuccessMsg(`Programme "${title.trim()}" updated successfully.`);
      } else {
        await api.post('/api/v1/programmes', payload);
        setSuccessMsg(`Programme "${title.trim()}" created successfully.`);
      }
      setModalOpen(false);
      fetchProgrammes();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to save programme.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishToggle = async (prog: Programme) => {
    setError(null);
    try {
      if (prog.status === 'ACTIVE') {
        await api.post(`/api/v1/programmes/${prog.id}/unpublish`, {});
        setSuccessMsg(`Programme "${prog.title}" moved to DRAFT.`);
      } else {
        await api.post(`/api/v1/programmes/${prog.id}/publish`, {});
        setSuccessMsg(`Programme "${prog.title}" published (ACTIVE).`);
      }
      fetchProgrammes();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to change programme publication status.');
    }
  };

  const handleArchiveConfirm = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    setError(null);
    try {
      await api.post(`/api/v1/programmes/${archiveTarget.id}/archive`, {});
      setSuccessMsg(`Programme "${archiveTarget.title}" safely archived.`);
      setArchiveTarget(null);
      fetchProgrammes();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to archive programme.');
    } finally {
      setArchiving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await api.delete(`/api/v1/programmes/${deleteTarget.id}`);
      setSuccessMsg(`Programme "${deleteTarget.title}" deleted.`);
      setDeleteTarget(null);
      fetchProgrammes();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete programme.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredProgrammes = programmes.filter((p) => {
    const q = search.trim().toLowerCase();
    const searchMatch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      (p.code || '').toLowerCase().includes(q) ||
      (p.certifications || []).some((c) => c.examCode.toLowerCase().includes(q));
    const statusMatch = statusFilter === 'ALL' || p.status === statusFilter;
    const catMatch = categoryFilter === 'ALL' || p.certificationCategory === categoryFilter;
    const lvlMatch = levelFilter === 'ALL' || p.certificationLevel === levelFilter;
    const typeMatch = typeFilter === 'ALL' || p.programmeType === typeFilter;
    return searchMatch && statusMatch && catMatch && lvlMatch && typeMatch;
  });

  const filteredModalCourses = allCourses.filter((c) => {
    const q = courseSearch.trim().toLowerCase();
    return !q || c.title.toLowerCase().includes(q) || (c.category || '').toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Programme Management</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Manage Microsoft Certification pathways, assign courses, control lifecycle status, and review poster credentials.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={handleOpenCreate}
          className="gap-2 self-start sm:self-auto bg-indigo-600 hover:bg-indigo-500"
        >
          <PlusCircle className="w-4 h-4" />
          Add Programme
        </Button>
      </div>

      {error && (
        <Alert variant="danger" title="Error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {successMsg && (
        <Alert variant="success" title="Success" onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}

      {/* Poster Category Distribution */}
      {!loading && programmes.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Poster Solution Area &amp; Status Distribution</CardTitle>
            <CardDescription>Live programmes grouped by Microsoft Certification Solution Area and legacy streams</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutChart
              ariaLabel="Programmes by solution area"
              centerValue={programmes.length}
              centerLabel="Programmes"
              segments={[
                {
                  label: 'Cloud & AI Platforms',
                  value: programmes.filter((p) => p.certificationCategory === 'Cloud & AI Platforms').length,
                  tone: 'sky',
                },
                {
                  label: 'AI Business Solutions',
                  value: programmes.filter((p) => p.certificationCategory === 'AI Business Solutions').length,
                  tone: 'indigo',
                },
                {
                  label: 'Security',
                  value: programmes.filter((p) => p.certificationCategory === 'Security').length,
                  tone: 'emerald',
                },
                {
                  label: 'Other / Legacy',
                  value: programmes.filter((p) => !p.certificationCategory).length,
                  tone: 'amber',
                },
              ]}
            />
          </CardContent>
        </Card>
      )}

      {/* Filter and Search Bar */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
            <div className="flex-1">
              <Input
                type="text"
                placeholder="Search by title, code, description, or exam code (e.g. AZ-900)..."
                aria-label="Search programmes"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                icon={<Search className="w-4 h-4" />}
              />
            </div>

            <div className="w-full md:w-48">
              <Select
                aria-label="Filter by certification category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'All Poster Categories' },
                  ...POSTER_CATEGORIES.map((c) => ({ value: c, label: c })),
                ]}
              />
            </div>

            <div className="w-full md:w-40">
              <Select
                aria-label="Filter by certification level"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'All Levels' },
                  ...POSTER_LEVELS.map((l) => ({ value: l, label: l })),
                ]}
              />
            </div>

            <div className="w-full md:w-44">
              <Select
                aria-label="Filter by organization track"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'ALL' | ProgrammeType)}
                options={[
                  { value: 'ALL', label: 'All Track Types' },
                  { value: 'PROFESSIONAL', label: 'Professional / Certs' },
                  { value: 'ESDP', label: 'ESDP (Legacy)' },
                  { value: 'CORPORATE', label: 'Corporate (Legacy)' },
                  { value: 'GOVERNMENT', label: 'Government' },
                ]}
              />
            </div>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg overflow-x-auto max-w-full w-fit">
            {(['ALL', 'ACTIVE', 'DRAFT', 'ARCHIVED'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  statusFilter === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s === 'ALL' ? `All (${programmes.length})` : `${s} (${programmes.filter((p) => p.status === s).length})`}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Programmes List */}
      {loading ? (
        <LoadingSpinner size="lg" message="Loading training programmes..." className="py-20" />
      ) : filteredProgrammes.length === 0 ? (
        <EmptyState
          icon={<Layers className="w-10 h-10 text-slate-400" />}
          title="No Programmes Found"
          description={
            search || statusFilter !== 'ALL' || categoryFilter !== 'ALL' || levelFilter !== 'ALL'
              ? 'No programmes matched your current search or filters.'
              : 'There are currently no training programmes configured on the platform.'
          }
          actionLabel="Create First Programme"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProgrammes.map((prog) => {
            const coursesCount = prog._count?.courses ?? prog.courses?.length ?? 0;
            const certsCount = prog._count?.certifications ?? prog.certifications?.length ?? 0;

            return (
              <Card key={prog.id} className="overflow-hidden hover:border-slate-300 transition-all flex flex-col justify-between">
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={prog.status === 'ACTIVE' ? 'success' : prog.status === 'DRAFT' ? 'warning' : 'outline'}
                        size="sm"
                      >
                        {prog.status}
                      </Badge>
                      {prog.certificationLevel && (
                        <Badge variant="info" size="sm">
                          {prog.certificationLevel}
                        </Badge>
                      )}
                    </div>
                    <Badge variant="outline" size="sm" className="font-mono text-[10px] text-slate-500">
                      {prog.code || prog.programmeType}
                    </Badge>
                  </div>

                  <div>
                    {prog.certificationCategory && (
                      <p className="text-[11px] font-bold text-sky-700 uppercase tracking-wider">
                        {prog.certificationCategory}
                      </p>
                    )}
                    <h2 className="text-base font-bold text-slate-900 line-clamp-1 mt-0.5">{prog.title}</h2>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                      {prog.shortDescription || prog.description}
                    </p>
                  </div>

                  {prog.certifications && prog.certifications.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {prog.certifications.slice(0, 4).map((cert) => (
                        <span
                          key={cert.id}
                          className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200"
                        >
                          {cert.examCode}
                        </span>
                      ))}
                      {prog.certifications.length > 4 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-50 text-slate-500">
                          +{prog.certifications.length - 4}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="pt-2 flex items-center justify-between gap-2 text-xs text-slate-500 border-t border-slate-100">
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                      <span>{coursesCount} Courses</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-sky-600" />
                      <span>{certsCount} Certs</span>
                    </span>
                    <span className="flex items-center gap-1 text-slate-600">
                      <Users className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{prog._count?.trainerAssignments ?? prog.trainerAssignments?.length ?? 0} Trainers</span>
                    </span>
                  </div>
                </div>

                <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => navigate(`/admin/programmes/${prog.id}`)}
                      className="gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Details
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => openCourseModal(prog)}
                      className="gap-1 text-sky-700 border-sky-200 hover:bg-sky-50"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      Assign Courses
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => openTrainerModal(prog)}
                      className="gap-1 text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Trainers
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() =>
                        setMappingTarget({
                          label: `Programme: ${prog.title}`,
                          programmeId: prog.id,
                        })
                      }
                      className="gap-1"
                    >
                      <Award className="w-3.5 h-3.5" />
                      Skills
                    </Button>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-200/70">
                    <div className="flex items-center gap-1.5">
                      <Button variant="outline" size="xs" onClick={() => handleOpenEdit(prog)} className="gap-1">
                        <Edit className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => handlePublishToggle(prog)}
                        className="gap-1"
                      >
                        {prog.status === 'ACTIVE' ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                            Unpublish
                          </>
                        ) : (
                          <>
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                            Publish
                          </>
                        )}
                      </Button>
                    </div>

                    <div className="flex items-center gap-1">
                      {prog.status !== 'ARCHIVED' && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setArchiveTarget(prog)}
                          title="Safely archive programme"
                          className="text-amber-700 hover:bg-amber-50 gap-1"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          Archive
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setDeleteTarget(prog)}
                        title="Delete programme"
                        className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Programme Modal */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editingProg ? `Edit Programme: ${editingProg.title}` : 'Create Certification Programme'}
        >
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs max-h-[75vh] overflow-y-auto pr-1">
            {formError && (
              <Alert variant="danger" title="Validation Alert">
                {formError}
              </Alert>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Programme Code</label>
                <Input
                  type="text"
                  placeholder="e.g. MS-CLOUD-AI-FUND"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-semibold text-slate-700 block mb-1">Programme Title *</label>
                <Input
                  type="text"
                  placeholder="e.g. Cloud & AI Platforms — Fundamentals"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Certification Category (Poster Area)"
                value={certCategory}
                onChange={(e) => setCertCategory(e.target.value)}
                options={[
                  { value: '', label: 'Select category (optional)...' },
                  ...POSTER_CATEGORIES.map((c) => ({ value: c, label: c })),
                ]}
              />

              <Select
                label="Certification Level (Poster Tier)"
                value={certLevel}
                onChange={(e) => setCertLevel(e.target.value)}
                options={[
                  { value: '', label: 'Select level (optional)...' },
                  ...POSTER_LEVELS.map((l) => ({ value: l, label: l })),
                ]}
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Short Summary</label>
              <Input
                type="text"
                placeholder="1–2 sentence pathway summary shown on catalogue cards..."
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
              />
            </div>

            <Textarea
              label="Detailed Description *"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Comprehensive programme overview, scope, and certification coverage..."
              rows={3}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Target Role / Audience</label>
                <Input
                  type="text"
                  placeholder="e.g. Cloud Administrators, AI Developers"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Est. Hours</label>
                  <Input
                    type="number"
                    min={1}
                    max={2000}
                    placeholder="45"
                    value={estimatedDurationHours}
                    onChange={(e) => setEstimatedDurationHours(e.target.value)}
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Sort Order</label>
                  <Input
                    type="number"
                    min={0}
                    max={10000}
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <Textarea
              label="Learning Objectives (one per line)"
              value={learningObjectivesText}
              onChange={(e) => setLearningObjectivesText(e.target.value)}
              placeholder="Explain core Azure services&#10;Design Zero Trust controls"
              rows={3}
            />

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Skills Covered (comma-separated)</label>
              <Input
                type="text"
                placeholder="Azure Core, Identity & Governance, RAG Architecture"
                value={skillsCoveredText}
                onChange={(e) => setSkillsCoveredText(e.target.value)}
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Prerequisites Summary</label>
              <Input
                type="text"
                placeholder="e.g. Recommended Cloud & AI Platforms Fundamentals before starting"
                value={prerequisitesSummary}
                onChange={(e) => setPrerequisitesSummary(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Programme Classification"
                required
                value={progType}
                onChange={(e) => setProgType(e.target.value as ProgrammeType)}
                options={[
                  { value: 'PROFESSIONAL', label: 'PROFESSIONAL - Certification Track' },
                  { value: 'ESDP', label: 'ESDP - Employability' },
                  { value: 'CORPORATE', label: 'CORPORATE - Partner Enterprise' },
                  { value: 'GOVERNMENT', label: 'GOVERNMENT - Public Initiative' },
                ]}
              />

              <Select
                label="Publication Status"
                required
                value={status}
                onChange={(e) => setStatus(e.target.value as ProgrammeStatus)}
                options={[
                  { value: 'ACTIVE', label: 'ACTIVE (Published)' },
                  { value: 'DRAFT', label: 'DRAFT (Unpublished)' },
                  { value: 'ARCHIVED', label: 'ARCHIVED (Safe Archive)' },
                ]}
              />
            </div>

            {departments.length > 0 && (
              <Select
                label="Owning Department"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                options={[
                  { value: '', label: 'Unassigned / Institute-wide' },
                  ...departments.map((d) => ({ value: d.id, label: d.name })),
                ]}
              />
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                {submitting ? 'Saving...' : editingProg ? 'Save Changes' : 'Create Programme'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Assign Courses Modal */}
      {courseModalProg && (
        <Modal
          isOpen={!!courseModalProg}
          onClose={() => setCourseModalProg(null)}
          title={`Assign Courses: ${courseModalProg.title}`}
        >
          <div className="space-y-3 text-xs">
            <Input
              type="text"
              placeholder="Filter courses by title or category..."
              value={courseSearch}
              onChange={(e) => setCourseSearch(e.target.value)}
              icon={<Search className="w-3.5 h-3.5" />}
            />

            <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
              {filteredModalCourses.length === 0 ? (
                <p className="p-4 text-center text-slate-400">No courses available.</p>
              ) : (
                filteredModalCourses.map((course) => {
                  const checked = selectedCourseIds.includes(course.id);
                  return (
                    <label
                      key={course.id}
                      className="flex items-start gap-2.5 p-2.5 hover:bg-slate-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleCourseSelection(course.id)}
                        className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                      />
                      <div className="flex-1">
                        <p className="font-semibold text-slate-900">{course.title}</p>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                          <span>{course.publicationStatus}</span>
                          {course.category && <span>• {course.category}</span>}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <span className="text-slate-500">{selectedCourseIds.length} courses selected</span>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setCourseModalProg(null)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" onClick={handleSaveAssignedCourses} disabled={courseSaving}>
                  {courseSaving ? 'Saving...' : 'Save Course Assignments'}
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Programme Trainers Modal */}
      {trainerModalProg && (
        <Modal
          isOpen={!!trainerModalProg}
          onClose={() => setTrainerModalProg(null)}
          title={`Assigned Trainers: ${trainerModalProg.title}`}
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              <p className="font-bold text-slate-800">Assign Approved Trainer</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Select
                  label="Trainer"
                  value={selectedTrainerId}
                  onChange={(e) => setSelectedTrainerId(e.target.value)}
                  options={[
                    { value: '', label: 'Select approved trainer...' },
                    ...approvedTrainers.map((t) => ({ value: t.id, label: `${t.name} (${t.email})` })),
                  ]}
                />
                <Select
                  label="Assignment Role"
                  value={assignmentRole}
                  onChange={(e) => setAssignmentRole(e.target.value as TrainerAssignmentRole)}
                  options={[
                    { value: 'LEAD_TRAINER', label: 'Lead Trainer' },
                    { value: 'CO_TRAINER', label: 'Co-Trainer' },
                    { value: 'MENTOR', label: 'Mentor' },
                  ]}
                />
              </div>
              <Button
                variant="primary"
                size="xs"
                onClick={handleAssignTrainer}
                disabled={trainerSaving || !selectedTrainerId}
              >
                {trainerSaving ? 'Assigning...' : 'Assign Trainer to Programme'}
              </Button>
            </div>

            <div>
              <p className="font-bold text-slate-800 mb-2">Current Assignments ({progTrainers.length})</p>
              {progTrainers.length === 0 ? (
                <p className="text-slate-400 italic">No trainers assigned to this programme yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {progTrainers.map((a) => (
                    <div key={a.id} className="p-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{a.trainer.name}</p>
                        <p className="text-[11px] text-slate-400">{a.trainer.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="info" size="sm">
                          {a.assignmentRole.replace('_', ' ')}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => handleRemoveTrainer(a.trainerId)}
                          className="text-rose-600 hover:bg-rose-50"
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Safe Archive Confirmation Modal */}
      {archiveTarget && (
        <Modal
          isOpen={!!archiveTarget}
          onClose={() => setArchiveTarget(null)}
          title={`Archive Programme: ${archiveTarget.title}`}
        >
          <div className="space-y-4 text-xs">
            <Alert variant="warning" title="Safe Archival">
              Archiving <strong>{archiveTarget.title}</strong> hides it from public and student programme listings while
              preserving all associated courses, enrollments, learner progress, and certificates.
            </Alert>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setArchiveTarget(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleArchiveConfirm} disabled={archiving}>
                {archiving ? 'Archiving...' : 'Confirm Archive'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <Modal
          isOpen={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          title={`Delete Programme: ${deleteTarget.title}`}
        >
          <div className="space-y-4 text-xs">
            <Alert variant="danger" title="Destructive Action">
              Are you sure you want to permanently delete <strong>{deleteTarget.title}</strong>? Any courses associated
              with this programme will be detached. Consider using Archive instead if historical tracking is needed.
            </Alert>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Deleting...' : 'Confirm Deletion'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Competency Mapping Modal */}
      <CompetencyMappingModal target={mappingTarget} onClose={() => setMappingTarget(null)} />
    </div>
  );
};
