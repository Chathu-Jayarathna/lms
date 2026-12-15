import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { extractApiList, makeKeyboardClickableProps } from '../../utils/apiParsers';
import { CourseVersionsModal } from '../../components/CourseVersionsModal';
import {
  Course,
  CourseApprovalStatus,
  CourseLifecycleStatus,
  DifficultyLevel,
  LearningPathItem,
  Programme,
  PublicationStatus,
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
  Tabs,
  Alert,
  LoadingSpinner,
  EmptyState,
  Modal,
  DonutChart,
} from '../../components/ui';
import {
  BookOpen,
  Search,
  PlusCircle,
  Edit,
  Eye,
  Trash2,
  Users,
  Layers,
  Send,
  Archive,
  BarChart2,
  History,
  Tag,
} from 'lucide-react';

export const CourseOversightPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialLifecycleParam = searchParams.get('lifecycle') as CourseLifecycleStatus | null;
  const reviewCourseIdParam = searchParams.get('reviewCourseId');

  const [courses, setCourses] = useState<Course[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [learningPaths, setLearningPaths] = useState<LearningPathItem[]>([]);
  const [activeTab, setActiveTab] = useState<'courses' | 'paths'>('courses');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [lifecycleFilter, setLifecycleFilter] = useState<'ALL' | CourseLifecycleStatus>(
    initialLifecycleParam || 'ALL'
  );
  const [statusFilter, setStatusFilter] = useState<'ALL' | PublicationStatus>('ALL');
  const [approvalFilter, setApprovalFilter] = useState<'ALL' | 'PENDING_REVIEW'>('ALL');
  const [progFilter, setProgFilter] = useState<'ALL' | string>('ALL');
  const [certFilter, setCertFilter] = useState<'ALL' | string>('ALL');
  const [trainerFilter, setTrainerFilter] = useState<'ALL' | string>('ALL');
  const [submittedFrom, setSubmittedFrom] = useState('');
  const [submittedTo, setSubmittedTo] = useState('');

  // Review Modal State
  const [reviewCourse, setReviewCourse] = useState<Course | null>(null);
  const [reviewDetail, setReviewDetail] = useState<Course | null>(null);
  const [reviewDetailLoading, setReviewDetailLoading] = useState(false);
  const [reviewDecision, setReviewDecision] = useState<CourseApprovalStatus>('APPROVED');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [reviewPublishNow, setReviewPublishNow] = useState(false);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // Create Learning Path Modal State
  const [lpModalOpen, setLpModalOpen] = useState(false);
  const [lpTitle, setLpTitle] = useState('');
  const [lpDesc, setLpDesc] = useState('');
  const [lpProgrammeId, setLpProgrammeId] = useState('');
  const [lpDifficulty, setLpDifficulty] = useState<DifficultyLevel>('BEGINNER');
  const [lpSelectedCourses, setLpSelectedCourses] = useState<string[]>([]);
  const [lpSaving, setLpSaving] = useState(false);

  // Action Modals State
  const [actionTarget, setActionTarget] = useState<{ course: Course; action: 'PUBLISH' | 'UNPUBLISH' | 'ARCHIVE' | 'DELETE' } | null>(null);
  const [actionSubmitting, setActionSubmitting] = useState(false);

  // Version History & Categories State
  const [versionCourseTarget, setVersionCourseTarget] = useState<Course | null>(null);
  const [categories, setCategories] = useState<Array<{ name: string; courseCount: number }>>([]);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [renamingCategory, setRenamingCategory] = useState<string | null>(null);
  const [renameTargetValue, setRenameTargetValue] = useState('');
  const [categorySaving, setCategorySaving] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, pRes, lpRes, catRes] = await Promise.all([
        api.get<any>('/api/v1/courses?limit=100'),
        api.get<any>('/api/v1/programmes'),
        api.get<any>('/api/v1/learning-paths').catch(() => ({ learningPaths: [] })),
        api.get<any>('/api/v1/courses/categories').catch(() => ({ categories: [] })),
      ]);

      const cList: Course[] = extractApiList<Course>(cRes, ['items', 'courses']);
      const pList: Programme[] = extractApiList<Programme>(pRes, ['items', 'programmes']);
      const lpList: LearningPathItem[] = lpRes?.learningPaths || lpRes?.data?.learningPaths || [];
      const catList = catRes?.categories || catRes?.data?.categories || [];

      setCourses(cList);
      setProgrammes(pList);
      setLearningPaths(Array.isArray(lpList) ? lpList : []);
      setCategories(Array.isArray(catList) ? catList : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch course directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!reviewCourseIdParam || loading || courses.length === 0) return;
    const target = courses.find((c) => c.id === reviewCourseIdParam);
    if (target) {
      void openReviewModal(target);
      const next = new URLSearchParams(searchParams);
      next.delete('reviewCourseId');
      setSearchParams(next, { replace: true });
    }
  }, [reviewCourseIdParam, loading, courses]);

  const handleExecuteAction = async () => {
    if (!actionTarget) return;
    const { course, action } = actionTarget;
    setActionSubmitting(true);
    setError(null);

    try {
      if (action === 'PUBLISH') {
        await api.post(`/api/v1/courses/${course.id}/publish`);
        setSuccessMsg(`Course "${course.title}" has been published.`);
      } else if (action === 'UNPUBLISH') {
        await api.post(`/api/v1/courses/${course.id}/unpublish`);
        setSuccessMsg(`Course "${course.title}" reverted to unpublished draft status.`);
      } else if (action === 'ARCHIVE') {
        await api.post(`/api/v1/courses/${course.id}/archive`);
        setSuccessMsg(`Course "${course.title}" has been archived.`);
      } else if (action === 'DELETE') {
        await api.delete(`/api/v1/courses/${course.id}`);
        setSuccessMsg(`Course "${course.title}" and all associated modules have been deleted.`);
      }
      setActionTarget(null);
      fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : `Failed to execute ${action.toLowerCase()} action.`);
    } finally {
      setActionSubmitting(false);
    }
  };

  const openReviewModal = async (course: Course) => {
    setReviewCourse(course);
    setReviewDetail(null);
    setReviewDecision('APPROVED');
    setReviewFeedback(course.reviewFeedback || '');
    setReviewPublishNow(false);
    setReviewDetailLoading(true);
    try {
      const detailRes = await api.get<any>(`/api/v1/courses/${course.id}`);
      const loaded: Course | undefined = detailRes?.course || detailRes?.data?.course;
      if (loaded) setReviewDetail(loaded);
    } catch {
      // keep summary fallback cleanly
    } finally {
      setReviewDetailLoading(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewCourse) return;
    if (
      (reviewDecision === 'REJECTED' || reviewDecision === 'CHANGES_REQUESTED') &&
      reviewFeedback.trim().length < 3
    ) {
      setError('Review comments are required when rejecting a course or requesting revisions.');
      return;
    }
    setReviewSubmitting(true);
    setError(null);
    try {
      await api.post(`/api/v1/courses/${reviewCourse.id}/review`, {
        decision: reviewDecision,
        feedback: reviewFeedback.trim() || undefined,
        publishImmediately: reviewDecision === 'APPROVED' && reviewPublishNow,
      });
      setSuccessMsg(`Review recorded for "${reviewCourse.title}" (${reviewDecision}).`);
      setReviewCourse(null);
      setReviewDetail(null);
      setReviewFeedback('');
      fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit course review.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleSaveLearningPath = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lpTitle.trim() || !lpDesc.trim()) return;
    setLpSaving(true);
    setError(null);
    try {
      await api.post('/api/v1/learning-paths', {
        title: lpTitle.trim(),
        description: lpDesc.trim(),
        programmeId: lpProgrammeId || null,
        difficultyLevel: lpDifficulty,
        status: 'PUBLISHED',
        courses: lpSelectedCourses.map((cid, idx) => ({
          courseId: cid,
          stepOrder: idx + 1,
          isRequired: true,
        })),
      });
      setSuccessMsg(`Learning path "${lpTitle}" created successfully.`);
      setLpModalOpen(false);
      setLpTitle('');
      setLpDesc('');
      setLpSelectedCourses([]);
      fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save learning path.');
    } finally {
      setLpSaving(false);
    }
  };

  const handleRenameCategory = async (oldCategory: string) => {
    setCategorySaving(true);
    setError(null);
    try {
      const res = await api.patch<{ message?: string }>('/api/v1/admin/courses/categories', {
        oldCategory,
        newCategory: renameTargetValue.trim() || null,
      });
      setSuccessMsg(
        res?.message || `Updated category "${oldCategory}".`
      );
      setRenamingCategory(null);
      setRenameTargetValue('');
      fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update course category.');
    } finally {
      setCategorySaving(false);
    }
  };

  const handleDeleteLearningPath = async (lp: LearningPathItem) => {
    setError(null);
    try {
      await api.delete(`/api/v1/learning-paths/${lp.id}`);
      setSuccessMsg(`Learning path "${lp.title}" deleted.`);
      fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete learning path.');
    }
  };

  const uniqueTrainers = Array.from(
    new Map(
      courses
        .filter((c) => c.instructor?.id)
        .map((c) => [c.instructor!.id, c.instructor!])
    ).values()
  ).sort((a, b) => a.name.localeCompare(b.name));

  const uniqueCertifications = Array.from(
    new Set(courses.map((c) => c.examCode).filter((x): x is string => Boolean(x)))
  ).sort();

  const resolveCourseLifecycle = (c: Course): CourseLifecycleStatus => {
    if (c.lifecycleStatus) return c.lifecycleStatus;
    if (c.publicationStatus === 'ARCHIVED') return 'ARCHIVED';
    if (c.publicationStatus === 'PUBLISHED') return 'PUBLISHED';
    if (c.approvalStatus === 'PENDING_REVIEW') return 'PENDING_APPROVAL';
    if (c.approvalStatus === 'CHANGES_REQUESTED') return 'REVISION_REQUIRED';
    if (c.approvalStatus === 'REJECTED') return 'REJECTED';
    if (c.approvalStatus === 'APPROVED') return c.lastPublishedAt ? 'UNPUBLISHED' : 'APPROVED';
    return c.lastPublishedAt ? 'UNPUBLISHED' : 'DRAFT';
  };

  const filteredCourses = courses.filter((c) => {
    const searchMatch =
      !search.trim() ||
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.description.toLowerCase().includes(search.toLowerCase()) ||
      (c.examCode || '').toLowerCase().includes(search.toLowerCase()) ||
      c.instructor?.name?.toLowerCase().includes(search.toLowerCase());
    const statusMatch = statusFilter === 'ALL' || c.publicationStatus === statusFilter;
    const approvalMatch = approvalFilter === 'ALL' || c.approvalStatus === approvalFilter;
    const lifecycleMatch = lifecycleFilter === 'ALL' || resolveCourseLifecycle(c) === lifecycleFilter;
    const progMatch = progFilter === 'ALL' || c.programmeId === progFilter;
    const certMatch = certFilter === 'ALL' || c.examCode === certFilter;
    const trainerMatch = trainerFilter === 'ALL' || c.instructorId === trainerFilter;
    const subDateStr = c.submittedForApprovalAt ? c.submittedForApprovalAt.slice(0, 10) : '';
    const dateFromOk = !submittedFrom || (Boolean(subDateStr) && subDateStr >= submittedFrom);
    const dateToOk = !submittedTo || (Boolean(subDateStr) && subDateStr <= submittedTo);
    return (
      searchMatch &&
      statusMatch &&
      approvalMatch &&
      lifecycleMatch &&
      progMatch &&
      certMatch &&
      trainerMatch &&
      dateFromOk &&
      dateToOk
    );
  });

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Curriculum & Course Oversight</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Audit institution-wide vocational offerings, inspect instructor ownership, and enforce publication standards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button
            variant="outline"
            onClick={() => setCategoryModalOpen(true)}
            className="gap-2"
          >
            <Tag className="w-4 h-4 text-sky-600" />
            Categories ({categories.length})
          </Button>
          <Button
            variant="outline"
            onClick={() => setLpModalOpen(true)}
            className="gap-2"
          >
            <Layers className="w-4 h-4" />
            New Learning Path
          </Button>
          <Button
            variant="primary"
            onClick={() => navigate('/instructor/courses/new')}
            className="gap-2 bg-indigo-600 hover:bg-indigo-500"
          >
            <PlusCircle className="w-4 h-4" />
            Create New Course
          </Button>
        </div>
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={(t) => setActiveTab(t as 'courses' | 'paths')}
        tabs={[
          { id: 'courses', label: 'Course Directory & Review Queue', badge: courses.length },
          { id: 'paths', label: 'Structured Learning Paths', badge: learningPaths.length },
        ]}
      />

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

      {/* Approval & Publication Summary Chart */}
      {!loading && courses.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Catalog Publication &amp; Approval Overview</CardTitle>
            <CardDescription>Live breakdown of approved, draft/pending review, and archived courses</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutChart
              ariaLabel="Course publication oversight distribution"
              centerValue={courses.length}
              centerLabel="Courses"
              segments={[
                {
                  label: 'Published / Approved',
                  value: courses.filter((c) => c.publicationStatus === 'PUBLISHED').length,
                  tone: 'emerald',
                },
                {
                  label: 'Draft / Pending Approval',
                  value: courses.filter((c) => c.publicationStatus === 'DRAFT').length,
                  tone: 'amber',
                },
                {
                  label: 'Archived',
                  value: courses.filter((c) => c.publicationStatus === 'ARCHIVED').length,
                  tone: 'slate',
                },
              ]}
            />
          </CardContent>
        </Card>
      )}

      {/* Filter and Search Bar */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex-1">
              <Input
                type="text"
                placeholder="Search courses by title, exam code, description, or instructor..."
                aria-label="Search courses"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                icon={<Search className="w-4 h-4" />}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="w-44">
                <Select
                  aria-label="Filter by Programme"
                  value={progFilter}
                  onChange={(e) => setProgFilter(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'All Programmes' },
                    ...programmes.map((p) => ({ value: p.id, label: p.title })),
                  ]}
                />
              </div>
              <div className="w-40">
                <Select
                  aria-label="Filter by Certification"
                  value={certFilter}
                  onChange={(e) => setCertFilter(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'All Certifications' },
                    ...uniqueCertifications.map((code) => ({ value: code, label: code })),
                  ]}
                />
              </div>
              <div className="w-40">
                <Select
                  aria-label="Filter by Trainer"
                  value={trainerFilter}
                  onChange={(e) => setTrainerFilter(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'All Trainers' },
                    ...uniqueTrainers.map((t) => ({ value: t.id, label: t.name })),
                  ]}
                />
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <input
                  type="date"
                  aria-label="Submitted from date"
                  value={submittedFrom}
                  onChange={(e) => setSubmittedFrom(e.target.value)}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
                />
                <span className="text-slate-400">–</span>
                <input
                  type="date"
                  aria-label="Submitted to date"
                  value={submittedTo}
                  onChange={(e) => setSubmittedTo(e.target.value)}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg overflow-x-auto max-w-full">
              {(
                [
                  { id: 'ALL', label: 'All Lifecycle' },
                  { id: 'DRAFT', label: 'Drafts' },
                  { id: 'PENDING_APPROVAL', label: `Pending Review (${courses.filter((c) => c.approvalStatus === 'PENDING_REVIEW').length})` },
                  { id: 'APPROVED', label: 'Approved (Ready)' },
                  { id: 'PUBLISHED', label: 'Published' },
                  { id: 'REVISION_REQUIRED', label: 'Needs Revision' },
                  { id: 'REJECTED', label: 'Rejected' },
                  { id: 'UNPUBLISHED', label: 'Unpublished' },
                  { id: 'ARCHIVED', label: 'Archived' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLifecycleFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                    lifecycleFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
              {(['ALL', 'PUBLISHED', 'DRAFT', 'ARCHIVED'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                    statusFilter === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {s === 'ALL' ? 'All Status' : s}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  setApprovalFilter((prev) => (prev === 'PENDING_REVIEW' ? 'ALL' : 'PENDING_REVIEW'))
                }
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  approvalFilter === 'PENDING_REVIEW'
                    ? 'bg-indigo-600 text-white'
                    : 'text-indigo-800 hover:bg-indigo-100'
                }`}
              >
                Pending Queue
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {activeTab === 'paths' ? (
        learningPaths.length === 0 ? (
          <EmptyState
            icon={<Layers className="w-10 h-10 text-slate-400" />}
            title="No Learning Paths Configured"
            description="Combine courses into sequenced learning paths under your training programmes."
            actionLabel="Create Learning Path"
            onAction={() => setLpModalOpen(true)}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {learningPaths.map((lp) => (
              <Card key={lp.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="info" size="sm">{lp.difficultyLevel}</Badge>
                      <Badge variant={lp.status === 'PUBLISHED' ? 'success' : 'outline'} size="sm">
                        {lp.status}
                      </Badge>
                      {lp.isDemo && <Badge variant="warning" size="sm">Demo Path</Badge>}
                    </div>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleDeleteLearningPath(lp)}
                      className="text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">{lp.title}</h2>
                    <p className="text-xs text-slate-500 mt-1">{lp.description}</p>
                  </div>
                  {lp.courses && lp.courses.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                      <p className="font-semibold text-slate-700">Sequenced Courses:</p>
                      {lp.courses.map((step) => (
                        <div key={step.id} className="flex items-center gap-2 text-slate-600">
                          <span className="font-mono text-[11px] text-indigo-700 font-bold">#{step.stepOrder}</span>
                          <span>{step.course.title}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : loading ? (
        <LoadingSpinner size="lg" message="Loading course directory..." className="py-20" />
      ) : filteredCourses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-10 h-10 text-slate-400" />}
          title="No Courses Found"
          description="No course records matched your query or publication status filter."
        />
      ) : (
        <div className="space-y-4">
          {filteredCourses.map((c) => {
            const modulesCount = c._count?.modules ?? c.modules?.length ?? 0;
            const enrollmentsCount = c._count?.enrollments ?? 0;

            return (
              <Card key={c.id} className="overflow-hidden hover:border-slate-300 transition-all">
                <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="space-y-2 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          c.publicationStatus === 'PUBLISHED'
                            ? 'success'
                            : c.publicationStatus === 'DRAFT'
                            ? 'warning'
                            : 'outline'
                        }
                        size="sm"
                      >
                        {c.publicationStatus}
                      </Badge>
                      {c.approvalStatus && c.approvalStatus !== 'NONE' && (
                        <Badge
                          variant={
                            c.approvalStatus === 'APPROVED'
                              ? 'success'
                              : c.approvalStatus === 'PENDING_REVIEW'
                              ? 'info'
                              : 'danger'
                          }
                          size="sm"
                        >
                          {c.approvalStatus.replace('_', ' ')}
                        </Badge>
                      )}
                      {c.category && (
                        <Badge variant="outline" size="sm" className="text-[10px]">
                          {c.category}
                        </Badge>
                      )}
                      {c.difficultyLevel && (
                        <Badge variant="outline" size="sm" className="text-[10px]">
                          {c.difficultyLevel}
                        </Badge>
                      )}
                      {c.version && (
                        <Badge variant="outline" size="sm" className="font-mono text-[10px]">
                          v{c.version}
                        </Badge>
                      )}
                      {c.isDemo && (
                        <Badge variant="warning" size="sm" className="text-[10px]">
                          Demonstration Content
                        </Badge>
                      )}
                      {c.programme && (
                        <Badge variant="outline" size="sm" className="text-slate-600 font-mono text-[10px]">
                          {c.programme.title}
                        </Badge>
                      )}
                    </div>

                    <div
                      {...makeKeyboardClickableProps(
                        () => navigate(`/admin/courses/${c.id}`),
                        `Inspect course details for ${c.title}`
                      )}
                      className="cursor-pointer rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 space-y-1.5"
                    >
                      <h2 className="text-base font-bold text-slate-900 hover:text-sky-700">{c.title}</h2>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{c.description}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        Instructor: {c.instructor?.name || 'Unassigned'}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-slate-400" />
                        {modulesCount} Modules
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-sky-500" />
                        {enrollmentsCount} Learners Enrolled
                      </span>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-wrap lg:flex-col items-stretch justify-end gap-2 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => navigate(`/admin/courses/${c.id}`)}
                        className="gap-1 font-semibold"
                        title="View course overview and learning materials"
                      >
                        <Eye className="w-3.5 h-3.5 text-sky-600" />
                        Details
                      </Button>

                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => navigate(`/instructor/courses/${c.id}/curriculum`)}
                        className="gap-1 font-semibold"
                      >
                        <Layers className="w-3.5 h-3.5 text-indigo-600" />
                        Curriculum
                      </Button>

                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => navigate(`/instructor/courses/${c.id}/progress`)}
                        className="gap-1 font-semibold text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                      >
                        <BarChart2 className="w-3.5 h-3.5" />
                        Progress
                      </Button>

                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => navigate(`/instructor/courses/${c.id}/edit`)}
                        title="Edit course details"
                      >
                        <Edit className="w-3.5 h-3.5 text-slate-500" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setVersionCourseTarget(c)}
                        title="Course version history & snapshots"
                        aria-label={`Version history for ${c.title}`}
                      >
                        <History className="w-3.5 h-3.5 text-indigo-600" />
                      </Button>
                    </div>

                    {/* Status Triggers */}
                    <div className="flex items-center gap-1.5 justify-end">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => openReviewModal(c)}
                        className="text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                      >
                        Review
                      </Button>
                      {c.publicationStatus === 'DRAFT' && c.approvalStatus === 'APPROVED' && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setActionTarget({ course: c, action: 'PUBLISH' })}
                          className="text-emerald-700 hover:bg-emerald-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Publish
                        </Button>
                      )}

                      {c.publicationStatus === 'PUBLISHED' && (
                        <>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => setActionTarget({ course: c, action: 'UNPUBLISH' })}
                            className="text-amber-700 hover:bg-amber-50"
                          >
                            Unpublish
                          </Button>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => setActionTarget({ course: c, action: 'ARCHIVE' })}
                            className="text-slate-600 hover:bg-slate-100"
                          >
                            <Archive className="w-3.5 h-3.5" />
                            Archive
                          </Button>
                        </>
                      )}

                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setActionTarget({ course: c, action: 'DELETE' })}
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

      {/* Confirmation Modal */}
      {actionTarget && (
        <Modal
          isOpen={!!actionTarget}
          onClose={() => setActionTarget(null)}
          title={`Confirm Course Action: ${actionTarget.action}`}
        >
          <div className="space-y-4 text-xs">
            {actionTarget.action === 'DELETE' ? (
              <Alert variant="danger" title="Irreversible Deletion">
                Deleting <strong>{actionTarget.course.title}</strong> will cascade delete all modules, lessons, learner progress records, and quizzes associated with this course!
              </Alert>
            ) : actionTarget.action === 'PUBLISH' ? (
              <p className="text-slate-600">
                Are you sure you want to publish <strong>{actionTarget.course.title}</strong>? It will immediately appear in the student catalogue.
              </p>
            ) : actionTarget.action === 'ARCHIVE' ? (
              <p className="text-slate-600">
                Are you sure you want to archive <strong>{actionTarget.course.title}</strong>? Enrolled students will retain access, but no new enrollments will be accepted.
              </p>
            ) : (
              <p className="text-slate-600">
                Are you sure you want to revert <strong>{actionTarget.course.title}</strong> to Draft?
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button variant="ghost" size="sm" onClick={() => setActionTarget(null)}>
                Cancel
              </Button>
              <Button
                variant={actionTarget.action === 'DELETE' ? 'danger' : 'primary'}
                size="sm"
                onClick={handleExecuteAction}
                disabled={actionSubmitting}
              >
                {actionSubmitting ? 'Processing...' : `Confirm ${actionTarget.action}`}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Course Review & Content Inspection Modal */}
      {reviewCourse && (
        <Modal
          isOpen={!!reviewCourse}
          onClose={() => {
            setReviewCourse(null);
            setReviewDetail(null);
          }}
          title={`Inspect & Review Course: ${reviewCourse.title}`}
          size="lg"
        >
          <form onSubmit={handleReviewSubmit} className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-slate-900">{reviewCourse.title}</p>
                <Badge variant="info" size="sm">
                  {resolveCourseLifecycle(reviewCourse).replace('_', ' ')}
                </Badge>
              </div>
              <p className="text-slate-600">
                Instructor: {reviewCourse.instructor?.name || 'Unassigned'} • Programme:{' '}
                {reviewCourse.programme?.title || 'Independent'}
                {reviewCourse.examCode ? ` • Cert: ${reviewCourse.examCode}` : ''}
              </p>
              {reviewCourse.submittedForApprovalAt && (
                <p className="text-[11px] text-slate-500">
                  Submitted: {new Date(reviewCourse.submittedForApprovalAt).toLocaleString()}
                </p>
              )}
            </div>

            {reviewDetailLoading ? (
              <div className="py-4 text-center text-slate-500">Loading modules, lessons, resources &amp; assessments...</div>
            ) : reviewDetail ? (
              <div className="space-y-2.5 max-h-60 overflow-y-auto border border-slate-200 rounded-lg p-3 bg-white">
                <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                  <Badge variant="outline" size="sm">
                    {reviewDetail.modules?.length ?? 0} Modules
                  </Badge>
                  <Badge variant="outline" size="sm">
                    {reviewDetail.modules?.reduce((acc, m) => acc + (m.lessons?.length || 0), 0) ?? 0} Lessons
                  </Badge>
                  <Badge variant="outline" size="sm">
                    {reviewDetail.quizzes?.length ?? 0} Quizzes
                  </Badge>
                  <Badge variant="outline" size="sm">
                    {reviewDetail.assignments?.length ?? 0} Practical Assignments
                  </Badge>
                </div>

                {(reviewDetail.modules || []).map((mod, idx) => (
                  <div key={mod.id} className="p-2 rounded bg-slate-50 border border-slate-200 space-y-1">
                    <p className="font-bold text-slate-800">
                      {idx + 1}. {mod.title} ({mod.lessons?.length || 0} lessons)
                    </p>
                    <ul className="pl-3 space-y-0.5 text-[11px] text-slate-600 list-disc">
                      {(mod.lessons || []).map((les) => (
                        <li key={les.id}>
                          {les.title} ({les.contentType}
                          {les.resources && les.resources.length > 0 ? `, ${les.resources.length} resource(s)` : ''})
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                {reviewDetail.reviewHistory && reviewDetail.reviewHistory.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 space-y-1">
                    <p className="font-bold text-slate-700">Prior Review History</p>
                    {reviewDetail.reviewHistory.slice(0, 4).map((ev) => (
                      <p key={ev.id} className="text-[11px] text-slate-600">
                        • <strong>{ev.action}</strong> by {ev.actorName || 'User'} ({new Date(ev.createdAt).toLocaleDateString()}):{' '}
                        {ev.comments || '—'}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            <Select
              label="Review Decision"
              value={reviewDecision}
              onChange={(e) => setReviewDecision(e.target.value as CourseApprovalStatus)}
              options={[
                { value: 'APPROVED', label: 'APPROVE — Passes quality & curriculum review (remains Draft until published)' },
                { value: 'CHANGES_REQUESTED', label: 'REQUEST REVISIONS — Return to Trainer with required updates' },
                { value: 'REJECTED', label: 'REJECT — Does not meet standards (reason required)' },
              ]}
            />

            {reviewDecision === 'APPROVED' && (
              <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={reviewPublishNow}
                  onChange={(e) => setReviewPublishNow(e.target.checked)}
                />
                Publish approved course immediately after approval (optional)
              </label>
            )}

            <Textarea
              label={
                reviewDecision === 'APPROVED'
                  ? 'Review Comments (Optional — visible to Trainer)'
                  : 'Review Comments / Required Changes (Mandatory — visible to Trainer)'
              }
              rows={3}
              required={reviewDecision !== 'APPROVED'}
              value={reviewFeedback}
              onChange={(e) => setReviewFeedback(e.target.value)}
              placeholder="Provide constructive curriculum feedback, revision requirements, or rejection rationale..."
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setReviewCourse(null);
                  setReviewDetail(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={reviewDecision === 'REJECTED' ? 'danger' : 'primary'}
                size="sm"
                disabled={reviewSubmitting}
              >
                {reviewSubmitting ? 'Submitting Review...' : 'Submit Review Decision'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Create Structured Learning Path Modal */}
      {lpModalOpen && (
        <Modal
          isOpen={lpModalOpen}
          onClose={() => setLpModalOpen(false)}
          title="Create Structured Learning Path"
        >
          <form onSubmit={handleSaveLearningPath} className="space-y-4 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Learning Path Title *</label>
              <Input
                value={lpTitle}
                onChange={(e) => setLpTitle(e.target.value)}
                placeholder="e.g. Core Employability & Workplace Readiness Track"
                required
              />
            </div>

            <Textarea
              label="Description *"
              rows={2}
              value={lpDesc}
              onChange={(e) => setLpDesc(e.target.value)}
              placeholder="Describe the sequenced progression and target career outcomes..."
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Programme"
                value={lpProgrammeId}
                onChange={(e) => setLpProgrammeId(e.target.value)}
                options={[
                  { value: '', label: 'Independent / Cross-Programme' },
                  ...programmes.map((p) => ({ value: p.id, label: p.title })),
                ]}
              />
              <Select
                label="Difficulty Level"
                value={lpDifficulty}
                onChange={(e) => setLpDifficulty(e.target.value as DifficultyLevel)}
                options={[
                  { value: 'BEGINNER', label: 'Beginner' },
                  { value: 'INTERMEDIATE', label: 'Intermediate' },
                  { value: 'ADVANCED', label: 'Advanced' },
                ]}
              />
            </div>

            <div>
              <p className="font-semibold text-slate-700 mb-1.5">Include Courses (Ordered by Selection)</p>
              <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-2 space-y-1">
                {courses.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 py-1 px-1 hover:bg-slate-50 rounded cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lpSelectedCourses.includes(c.id)}
                      onChange={(e) =>
                        setLpSelectedCourses((prev) =>
                          e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                        )
                      }
                    />
                    <span className="font-medium text-slate-800">{c.title}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button type="button" variant="ghost" size="sm" onClick={() => setLpModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={lpSaving}>
                {lpSaving ? 'Creating...' : 'Create Learning Path'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Course Version History Modal */}
      <CourseVersionsModal
        courseId={versionCourseTarget?.id || null}
        courseTitle={versionCourseTarget?.title || ''}
        isOpen={Boolean(versionCourseTarget)}
        onClose={() => setVersionCourseTarget(null)}
        onVersionCreated={() => fetchData()}
      />

      {/* Manage Course Categories Modal */}
      {categoryModalOpen && (
        <Modal
          isOpen={categoryModalOpen}
          onClose={() => {
            setCategoryModalOpen(false);
            setRenamingCategory(null);
            setRenameTargetValue('');
          }}
          title="Manage Course Categories"
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600">
              Review categories currently assigned across platform courses. Rename a category to standardize naming across multiple courses simultaneously.
            </p>
            {categories.length === 0 ? (
              <p className="text-slate-500 text-center py-6">
                No course categories are assigned yet. Set a category when creating or editing a course.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {categories.map((cat) => (
                  <div
                    key={cat.name}
                    className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900">{cat.name}</span>
                        <span className="ml-2 text-[11px] text-slate-500">
                          {cat.courseCount} {cat.courseCount === 1 ? 'course' : 'courses'}
                        </span>
                      </div>
                      {renamingCategory !== cat.name && (
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setRenamingCategory(cat.name);
                            setRenameTargetValue(cat.name);
                          }}
                        >
                          Rename
                        </Button>
                      )}
                    </div>
                    {renamingCategory === cat.name && (
                      <div className="flex items-center gap-2">
                        <Input
                          value={renameTargetValue}
                          onChange={(e) => setRenameTargetValue(e.target.value)}
                          placeholder="New category name (blank to clear)"
                          disabled={categorySaving}
                        />
                        <Button
                          variant="primary"
                          size="xs"
                          isLoading={categorySaving}
                          onClick={() => handleRenameCategory(cat.name)}
                        >
                          Save
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => {
                            setRenamingCategory(null);
                            setRenameTargetValue('');
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end pt-2 border-t border-slate-200">
              <Button variant="outline" size="sm" onClick={() => setCategoryModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
