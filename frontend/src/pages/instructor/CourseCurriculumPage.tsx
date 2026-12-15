import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  ContentType,
  Course,
  Lesson,
  LessonActivityType,
  LessonCompletionRequirement,
  Module,
  ModuleCompletionRequirement,
  PublicationStatus,
  ResourceType,
} from '../../types/lms';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import {
  Layers,
  ArrowLeft,
  PlusCircle,
  FileText,
  Video,
  FileDown,
  Edit,
  Trash2,
  ChevronUp,
  ChevronDown,
  Upload,
  AlertTriangle,
  Clock,
  ShieldAlert,
  CheckCircle,
  Award,
  Eye,
  Send,
} from 'lucide-react';
import {
  CompetencyMappingModal,
  CompetencyMappingTarget,
} from '../../components/competency/CompetencyMappingModal';

export const CourseCurriculumPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isForbidden, setIsForbidden] = useState(false);

  // Module modal state
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<Module | null>(null);
  const [moduleTitle, setModuleTitle] = useState('');
  const [moduleDescription, setModuleDescription] = useState('');
  const [moduleObjectivesText, setModuleObjectivesText] = useState('');
  const [moduleDuration, setModuleDuration] = useState<string>('');
  const [moduleCompletionReq, setModuleCompletionReq] = useState<ModuleCompletionRequirement>('ALL_LESSONS');
  const [moduleSubmitting, setModuleSubmitting] = useState(false);

  // Lesson modal state
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [targetModuleId, setTargetModuleId] = useState<string | null>(null);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonDescription, setLessonDescription] = useState('');
  const [lessonObjectivesText, setLessonObjectivesText] = useState('');
  const [lessonActivityType, setLessonActivityType] = useState<LessonActivityType>('READING');
  const [lessonCompletionReq, setLessonCompletionReq] = useState<LessonCompletionRequirement>('VIEW_OR_MARK');
  const [lessonContentType, setLessonContentType] = useState<ContentType>('ARTICLE');
  const [lessonContentRef, setLessonContentRef] = useState('');
  const [lessonDuration, setLessonDuration] = useState<number>(15);
  const [lessonStatus, setLessonStatus] = useState<PublicationStatus>('PUBLISHED');
  const [lessonSubmitting, setLessonSubmitting] = useState(false);

  // Lesson Supplementary Resource Attachment State
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceType, setResourceType] = useState<ResourceType>('LINK');
  const [resourceUrl, setResourceUrl] = useState('');
  const [resourceSaving, setResourceSaving] = useState(false);
  const [submittingApproval, setSubmittingApproval] = useState(false);

  // File upload state
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Delete confirmation modals
  const [deleteModuleTarget, setDeleteModuleTarget] = useState<Module | null>(null);
  const [deleteLessonTarget, setDeleteLessonTarget] = useState<Lesson | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [mappingTarget, setMappingTarget] = useState<CompetencyMappingTarget | null>(null);

  const fetchCourseData = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    setIsForbidden(false);

    try {
      const res = await api.get<any>(`/api/v1/courses/${courseId}`);
      const courseData: Course = res?.course || res?.data?.course || res?.data || res;

      const canManageCourse =
        courseData.permissions?.canManage !== undefined
          ? courseData.permissions.canManage
          : !courseData.instructorId || courseData.instructorId === user?.id;

      if (user && user.role === 'INSTRUCTOR' && !canManageCourse) {
        setIsForbidden(true);
        setError('You are not authorized to manage the curriculum for this course.');
        return;
      }

      setCourse(courseData);
    } catch (err: any) {
      if (err?.statusCode === 403 || err?.message?.toLowerCase().includes('permission') || err?.message?.toLowerCase().includes('forbidden')) {
        setIsForbidden(true);
        setError('Authorization Failure: You do not own this course.');
      } else {
        setError(err instanceof Error ? err.message : 'Could not fetch course curriculum.');
      }
    } finally {
      setLoading(false);
    }
  }, [courseId, user]);

  useEffect(() => {
    fetchCourseData();
  }, [fetchCourseData]);

  // Module Actions
  const handleOpenAddModule = () => {
    setEditingModule(null);
    setModuleTitle('');
    setModuleDescription('');
    setModuleObjectivesText('');
    setModuleDuration('');
    setModuleCompletionReq('ALL_LESSONS');
    setModuleModalOpen(true);
  };

  const handleOpenEditModule = (mod: Module) => {
    setEditingModule(mod);
    setModuleTitle(mod.title);
    setModuleDescription(mod.description || '');
    setModuleObjectivesText((mod.learningObjectives || []).join('\n'));
    setModuleDuration(mod.estimatedDurationMinutes ? String(mod.estimatedDurationMinutes) : '');
    setModuleCompletionReq(mod.completionRequirement || 'ALL_LESSONS');
    setModuleModalOpen(true);
  };

  const handleSaveModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moduleTitle.trim()) return;

    setModuleSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    const modulePayload = {
      title: moduleTitle.trim(),
      description: moduleDescription.trim() || undefined,
      learningObjectives: moduleObjectivesText
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length >= 2),
      estimatedDurationMinutes: moduleDuration ? Number(moduleDuration) : null,
      completionRequirement: moduleCompletionReq,
    };

    try {
      if (editingModule) {
        await api.patch(`/api/v1/modules/${editingModule.id}`, modulePayload);
        setSuccessMsg(`Module "${moduleTitle}" updated successfully.`);
      } else {
        await api.post(`/api/v1/courses/${courseId}/modules`, modulePayload);
        setSuccessMsg(`Module "${moduleTitle}" created successfully.`);
      }

      setModuleModalOpen(false);
      await fetchCourseData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save module.');
    } finally {
      setModuleSubmitting(false);
    }
  };

  const handleReorderModules = async (direction: 'UP' | 'DOWN', currentIndex: number) => {
    if (!course?.modules) return;
    const mods = [...course.modules];
    const targetIndex = direction === 'UP' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= mods.length) return;

    // Swap items
    const temp = mods[currentIndex];
    const target = mods[targetIndex];
    if (!temp || !target) return;
    mods[currentIndex] = target;
    mods[targetIndex] = temp;

    const payload = {
      modules: mods.map((m, idx) => ({
        moduleId: m.id,
        ordering: idx + 1,
      })),
    };

    try {
      await api.post(`/api/v1/courses/${courseId}/modules/reorder`, payload);
      await fetchCourseData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to reorder modules.');
    }
  };

  const handleDeleteModule = async () => {
    if (!deleteModuleTarget) return;
    setDeleteSubmitting(true);
    try {
      await api.delete(`/api/v1/modules/${deleteModuleTarget.id}`);
      setSuccessMsg(`Module "${deleteModuleTarget.title}" deleted.`);
      setDeleteModuleTarget(null);
      await fetchCourseData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete module.');
    } finally {
      setDeleteSubmitting(false);
    }
  };

  // Lesson Actions
  const handleOpenAddLesson = (moduleId: string) => {
    setTargetModuleId(moduleId);
    setEditingLesson(null);
    setLessonTitle('');
    setLessonDescription('');
    setLessonObjectivesText('');
    setLessonActivityType('READING');
    setLessonCompletionReq('VIEW_OR_MARK');
    setLessonContentType('ARTICLE');
    setLessonContentRef('');
    setLessonDuration(15);
    setLessonStatus('PUBLISHED');
    setUploadedFileName(null);
    setResourceTitle('');
    setResourceType('LINK');
    setResourceUrl('');
    setLessonModalOpen(true);
  };

  const handleOpenEditLesson = (lesson: Lesson, moduleId: string) => {
    setTargetModuleId(moduleId);
    setEditingLesson(lesson);
    setLessonTitle(lesson.title);
    setLessonDescription(lesson.description || '');
    setLessonObjectivesText((lesson.learningObjectives || []).join('\n'));
    setLessonActivityType(lesson.activityType || 'READING');
    setLessonCompletionReq(lesson.completionRequirement || 'VIEW_OR_MARK');
    setLessonContentType(lesson.contentType);
    setLessonContentRef(lesson.contentRef || '');
    setLessonDuration(lesson.durationMinutes || 15);
    setLessonStatus(lesson.publicationStatus || 'PUBLISHED');
    setUploadedFileName(null);
    setResourceTitle('');
    setResourceType('LINK');
    setResourceUrl('');
    setLessonModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFile(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (courseId) formData.append('courseId', courseId);
      if (editingLesson) formData.append('lessonId', editingLesson.id);
      formData.append('category', 'LESSON_ATTACHMENT');

      const res = await api.postFormData<any>('/api/v1/uploads/materials', formData);
      const fileData = res?.file || res?.data?.file || res?.data || res;
      const refString = fileData?.downloadUrl || fileData?.fileUrl || fileData?.fileId || fileData?.id || file.name;

      setLessonContentRef(refString);
      setUploadedFileName(file.name);
      setSuccessMsg(`File "${file.name}" uploaded successfully.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'File upload failed. Ensure file is within 25MB.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonTitle.trim() || !lessonContentRef.trim()) return;

    setLessonSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    const payload = {
      title: lessonTitle.trim(),
      description: lessonDescription.trim() || null,
      learningObjectives: lessonObjectivesText
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length >= 2),
      activityType: lessonActivityType,
      completionRequirement: lessonCompletionReq,
      contentType: lessonContentType,
      contentRef: lessonContentRef.trim(),
      durationMinutes: Number(lessonDuration) || 15,
      publicationStatus: lessonStatus,
    };

    try {
      if (editingLesson) {
        await api.patch(`/api/v1/lessons/${editingLesson.id}`, payload);
        setSuccessMsg(`Lesson "${lessonTitle}" updated successfully.`);
      } else if (targetModuleId) {
        await api.post(`/api/v1/modules/${targetModuleId}/lessons`, payload);
        setSuccessMsg(`Lesson "${lessonTitle}" created successfully.`);
      }

      setLessonModalOpen(false);
      await fetchCourseData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save lesson.');
    } finally {
      setLessonSubmitting(false);
    }
  };

  const handleAttachResource = async () => {
    if (!editingLesson || !resourceTitle.trim() || !resourceUrl.trim()) return;
    setResourceSaving(true);
    setError(null);
    try {
      const res = await api.post<any>(`/api/v1/lessons/${editingLesson.id}/resources`, {
        title: resourceTitle.trim(),
        resourceType,
        url: resourceUrl.trim(),
      });
      const created = res?.resource || res?.data?.resource;
      if (created) {
        setEditingLesson({
          ...editingLesson,
          resources: [...(editingLesson.resources || []), created],
        });
      }
      setResourceTitle('');
      setResourceUrl('');
      setSuccessMsg('Supplementary resource attached to lesson.');
      await fetchCourseData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to attach resource.');
    } finally {
      setResourceSaving(false);
    }
  };

  const handleRemoveResource = async (resourceId: string) => {
    if (!editingLesson) return;
    setError(null);
    try {
      await api.delete(`/api/v1/lessons/${editingLesson.id}/resources/${resourceId}`);
      setEditingLesson({
        ...editingLesson,
        resources: (editingLesson.resources || []).filter((r) => r.id !== resourceId),
      });
      setSuccessMsg('Resource removed from lesson.');
      await fetchCourseData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to remove resource.');
    }
  };

  const handleSubmitCourseForApproval = async () => {
    if (!course) return;
    setSubmittingApproval(true);
    setError(null);
    try {
      await api.post(`/api/v1/courses/${course.id}/submit-for-approval`);
      setSuccessMsg(`"${course.title}" submitted for Administrator review and approval.`);
      await fetchCourseData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not submit course for approval.');
    } finally {
      setSubmittingApproval(false);
    }
  };

  const handleReorderLessons = async (moduleId: string, direction: 'UP' | 'DOWN', currentIndex: number) => {
    const mod = course?.modules?.find((m) => m.id === moduleId);
    if (!mod || !mod.lessons) return;
    const lessons = [...mod.lessons];
    const targetIndex = direction === 'UP' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= lessons.length) return;

    const temp = lessons[currentIndex];
    const target = lessons[targetIndex];
    if (!temp || !target) return;
    lessons[currentIndex] = target;
    lessons[targetIndex] = temp;

    const payload = {
      lessons: lessons.map((l, idx) => ({
        lessonId: l.id,
        ordering: idx + 1,
      })),
    };

    try {
      await api.post(`/api/v1/modules/${moduleId}/lessons/reorder`, payload);
      await fetchCourseData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to reorder lessons.');
    }
  };

  const handleDeleteLesson = async () => {
    if (!deleteLessonTarget) return;
    setDeleteSubmitting(true);
    try {
      await api.delete(`/api/v1/lessons/${deleteLessonTarget.id}`);
      setSuccessMsg(`Lesson "${deleteLessonTarget.title}" deleted.`);
      setDeleteLessonTarget(null);
      await fetchCourseData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete lesson.');
    } finally {
      setDeleteSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading curriculum manager..." className="py-24" />;
  }

  if (isForbidden || !course) {
    return (
      <div className="max-w-2xl mx-auto py-12 space-y-4">
        <Card className="border-rose-200 bg-rose-50/50">
          <CardContent className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-rose-950">Curriculum Access Denied</h2>
              <p className="text-xs sm:text-sm text-rose-700 mt-2 max-w-md mx-auto leading-relaxed">
                You do not have permission to manage the modules or lessons of this course.
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => navigate('/instructor/courses')}
              className="gap-2 bg-white"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to Assigned Courses
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const modules = course.modules || [];

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Button
              variant="ghost"
              size="xs"
              onClick={() => navigate('/instructor/courses')}
              className="gap-1 text-slate-500 hover:text-slate-800 -ml-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Courses
            </Button>
            <span className="text-slate-300">/</span>
            <span className="text-xs font-semibold text-slate-500 truncate max-w-xs">{course.title}</span>
          </div>

          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Curriculum Manager</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Structure modules, sequence learning materials, and attach articles, videos, and documents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/instructor/courses/${course.id}/edit`)}
            className="gap-1.5"
          >
            <Edit className="w-4 h-4" />
            Course Details
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/instructor/courses/${course.id}/preview`)}
            className="gap-1.5"
          >
            <Eye className="w-4 h-4" />
            Preview Course
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setMappingTarget({
                label: `Course: ${course.title}`,
                courseId: course.id,
              })
            }
            className="gap-1.5 text-sky-700 border-sky-200 hover:bg-sky-50"
          >
            <Award className="w-4 h-4" />
            Map Competencies
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/instructor/courses/${course.id}/quizzes`)}
            className="gap-1.5"
          >
            Quizzes ({course.quizzes?.length || 0})
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/instructor/courses/${course.id}/hub`)}
            className="gap-1.5"
          >
            Assignments ({course.assignments?.length || 0})
          </Button>

          {course.approvalStatus !== 'APPROVED' && course.approvalStatus !== 'PENDING_REVIEW' && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleSubmitCourseForApproval}
              disabled={submittingApproval || modules.length === 0 || modules.some((m) => (m.lessons?.length ?? 0) === 0)}
              className="gap-1.5 text-indigo-700 border-indigo-200 hover:bg-indigo-50"
            >
              <Send className="w-4 h-4" />
              {submittingApproval
                ? 'Submitting...'
                : course.approvalStatus === 'CHANGES_REQUESTED' || course.approvalStatus === 'REJECTED'
                ? 'Resubmit for Approval'
                : 'Submit for Approval'}
            </Button>
          )}

          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenAddModule}
            className="gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            Add Module
          </Button>
        </div>
      </div>

      {course.approvalStatus && course.approvalStatus !== 'NONE' && (
        <Alert
          variant={
            course.approvalStatus === 'APPROVED'
              ? 'success'
              : course.approvalStatus === 'PENDING_REVIEW'
              ? 'info'
              : 'warning'
          }
          title={`Approval Workflow Status: ${course.approvalStatus.replace('_', ' ')}`}
        >
          {course.reviewFeedback ||
            (course.approvalStatus === 'PENDING_REVIEW'
              ? 'Submitted and awaiting Administrator quality review.'
              : 'Course review metadata synchronized.')}
        </Alert>
      )}

      {/* Pre-Submission Curriculum Readiness Checklist */}
      {(() => {
        const totalLessons = modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
        const totalAssessments = (course.quizzes?.length || 0) + (course.assignments?.length || 0);
        const emptyMods = modules.filter((m) => (m.lessons?.length || 0) === 0).length;
        const checks = [
          { label: 'Programme Assigned', ok: Boolean(course.programmeId) },
          { label: 'Learning Objectives', ok: (course.learningObjectives?.length || 0) > 0 },
          { label: `Modules (${modules.length}/5–10 rec.)`, ok: modules.length >= 5 && modules.length <= 10 },
          { label: `Lessons (${totalLessons}, 0 empty mod.)`, ok: totalLessons > 0 && emptyMods === 0 },
          { label: `Assessments (${totalAssessments})`, ok: totalAssessments > 0 },
        ];
        return (
          <Card className="border-slate-200 bg-slate-50/60">
            <CardContent className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-700">Submission Readiness Checklist:</span>
              <div className="flex flex-wrap items-center gap-2">
                {checks.map((chk) => (
                  <Badge key={chk.label} variant={chk.ok ? 'success' : 'warning'} size="sm">
                    {chk.ok ? '✓ ' : '○ '}
                    {chk.label}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {successMsg && (
        <Alert variant="success" title="Success">
          {successMsg}
        </Alert>
      )}

      {error && (
        <Alert variant="danger" title="Error">
          {error}
        </Alert>
      )}

      {/* Modules and Lessons Tree */}
      {modules.length === 0 ? (
        <EmptyState
          icon={<Layers className="w-10 h-10 text-slate-400" />}
          title="No Modules Created Yet"
          description="Start building your course syllabus by creating your first curriculum module."
          actionLabel="Create First Module"
          onAction={handleOpenAddModule}
        />
      ) : (
        <div className="space-y-5">
          {modules.map((mod, modIdx) => (
            <Card key={mod.id} className="overflow-hidden border-slate-200 shadow-sm">
              {/* Module Header Bar */}
              <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Module {modIdx + 1}
                    </span>
                    <h2 className="text-base font-bold text-slate-900">{mod.title}</h2>
                  </div>
                  {mod.description && (
                    <p className="text-xs text-slate-500">{mod.description}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white">
                    <button
                      type="button"
                      disabled={modIdx === 0}
                      onClick={() => handleReorderModules('UP', modIdx)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Move module up"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={modIdx === modules.length - 1}
                      onClick={() => handleReorderModules('DOWN', modIdx)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed border-l border-slate-200"
                      title="Move module down"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>

                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() =>
                      setMappingTarget({
                        label: `Module: ${mod.title}`,
                        moduleId: mod.id,
                      })
                    }
                    className="gap-1 text-slate-600"
                    title="Map competencies to module"
                  >
                    <Award className="w-3.5 h-3.5" />
                    Skills
                  </Button>

                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => handleOpenAddLesson(mod.id)}
                    className="gap-1 font-semibold text-sky-700 border-sky-300 hover:bg-sky-50"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    Add Lesson
                  </Button>

                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => handleOpenEditModule(mod)}
                    title="Edit module title"
                  >
                    <Edit className="w-3.5 h-3.5 text-slate-500" />
                  </Button>

                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => setDeleteModuleTarget(mod)}
                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    title="Delete module"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              {/* Module Lessons List */}
              <div className="divide-y divide-slate-100">
                {(!mod.lessons || mod.lessons.length === 0) ? (
                  <div className="p-6 text-center text-xs text-slate-400 italic bg-white">
                    No lessons yet in this module. Click "Add Lesson" above to add material.
                  </div>
                ) : (
                  mod.lessons.map((lesson, lesIdx) => (
                    <div
                      key={lesson.id}
                      className="p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 mt-0.5 text-slate-600">
                          {lesson.contentType === 'VIDEO' ? (
                            <Video className="w-4 h-4 text-purple-600" />
                          ) : lesson.contentType === 'DOCUMENT' ? (
                            <FileDown className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <FileText className="w-4 h-4 text-sky-600" />
                          )}
                        </div>

                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-400">
                              {modIdx + 1}.{lesIdx + 1}
                            </span>
                            <h3 className="text-sm font-bold text-slate-900">{lesson.title}</h3>
                            <Badge variant="outline" size="sm" className="text-[10px] uppercase">
                              {lesson.contentType}
                            </Badge>
                            {lesson.publicationStatus === 'DRAFT' && (
                              <Badge variant="warning" size="sm" className="text-[10px]">
                                Draft
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-slate-500">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-400" />
                              {lesson.durationMinutes || 15} mins
                            </span>
                            <span className="truncate max-w-sm font-mono text-[10px] text-slate-400">
                              {lesson.contentRef}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Lesson Order and Actions */}
                      <div className="flex items-center gap-1.5 self-end sm:self-auto">
                        <div className="flex items-center border border-slate-200 rounded-md overflow-hidden bg-white">
                          <button
                            type="button"
                            disabled={lesIdx === 0}
                            onClick={() => handleReorderLessons(mod.id, 'UP', lesIdx)}
                            className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Move lesson up"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={lesIdx === (mod.lessons?.length || 1) - 1}
                            onClick={() => handleReorderLessons(mod.id, 'DOWN', lesIdx)}
                            className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed border-l border-slate-200"
                            title="Move lesson down"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => handleOpenEditLesson(lesson, mod.id)}
                          title="Edit lesson"
                        >
                          <Edit className="w-3.5 h-3.5 text-slate-500" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setDeleteLessonTarget(lesson)}
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          title="Delete lesson"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Module Create/Edit Modal */}
      {moduleModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => !moduleSubmitting && setModuleModalOpen(false)}
          title={editingModule ? 'Edit Module' : 'Create New Module'}
          size="md"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setModuleModalOpen(false)}
                disabled={moduleSubmitting}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveModule}
                disabled={moduleSubmitting || !moduleTitle.trim()}
              >
                {moduleSubmitting ? 'Saving...' : editingModule ? 'Update Module' : 'Create Module'}
              </Button>
            </div>
          }
        >
          <form onSubmit={handleSaveModule} className="space-y-4 py-2">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                Module Title <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                placeholder="e.g. Module 1: Foundations of Business Communication"
                value={moduleTitle}
                onChange={(e) => setModuleTitle(e.target.value)}
                autoFocus
                required
              />
            </div>

            <Textarea
              label="Module Summary & Topics"
              rows={2}
              placeholder="Provide a brief description of the topics covered in this module..."
              value={moduleDescription}
              onChange={(e) => setModuleDescription(e.target.value)}
            />

            <Textarea
              label="Module Learning Objectives (One per line)"
              rows={2}
              placeholder={"Identify key workplace bottlenecks\nDraft clear stakeholder summaries"}
              value={moduleObjectivesText}
              onChange={(e) => setModuleObjectivesText(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                type="number"
                label="Estimated Duration (Minutes)"
                min={1}
                placeholder="e.g. 60"
                value={moduleDuration}
                onChange={(e) => setModuleDuration(e.target.value)}
              />
              <Select
                label="Completion Requirement"
                value={moduleCompletionReq}
                onChange={(e) => setModuleCompletionReq(e.target.value as ModuleCompletionRequirement)}
                options={[
                  { value: 'ALL_LESSONS', label: 'Complete All Lessons' },
                  { value: 'LESSONS_AND_QUIZ', label: 'Complete Lessons & Module Quiz' },
                  { value: 'MINIMUM_PERCENT', label: 'Minimum Progress Threshold' },
                ]}
              />
            </div>
          </form>
        </Modal>
      )}

      {/* Lesson Create/Edit Modal */}
      {lessonModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => !lessonSubmitting && setLessonModalOpen(false)}
          title={editingLesson ? 'Edit Lesson' : 'Add New Lesson'}
          size="lg"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLessonModalOpen(false)}
                disabled={lessonSubmitting}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveLesson}
                disabled={lessonSubmitting || !lessonTitle.trim() || !lessonContentRef.trim()}
              >
                {lessonSubmitting ? 'Saving...' : editingLesson ? 'Update Lesson' : 'Create Lesson'}
              </Button>
            </div>
          }
        >
          <form onSubmit={handleSaveLesson} className="space-y-4 py-2">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                Lesson Title <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                placeholder="e.g. Structuring Clear and Concise Executive Emails"
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Content Type"
                required
                value={lessonContentType}
                onChange={(e) => setLessonContentType(e.target.value as ContentType)}
                options={[
                  { value: 'ARTICLE', label: 'Article / Text Guide' },
                  { value: 'VIDEO', label: 'Video Lecture (URL)' },
                  { value: 'DOCUMENT', label: 'Document / Resource File' },
                  { value: 'LINK', label: 'External Web Resource (URL)' },
                ]}
              />

              <Input
                type="number"
                label="Estimated Duration (Minutes)"
                min={1}
                max={300}
                value={lessonDuration}
                onChange={(e) => setLessonDuration(parseInt(e.target.value, 10) || 15)}
              />

              <Select
                label="Learning Activity Type"
                value={lessonActivityType}
                onChange={(e) => setLessonActivityType(e.target.value as LessonActivityType)}
                options={[
                  { value: 'READING', label: 'Structured Reading' },
                  { value: 'VIDEO_LECTURE', label: 'Video Lecture' },
                  { value: 'EXERCISE', label: 'Practical Exercise' },
                  { value: 'LAB', label: 'Hands-on Lab' },
                  { value: 'DISCUSSION', label: 'Guided Reflection / Discussion' },
                  { value: 'QUIZ_PREP', label: 'Assessment Prep' },
                  { value: 'DOWNLOADABLE', label: 'Downloadable Worksheet' },
                ]}
              />

              <Select
                label="Completion Requirement"
                value={lessonCompletionReq}
                onChange={(e) => setLessonCompletionReq(e.target.value as LessonCompletionRequirement)}
                options={[
                  { value: 'VIEW_OR_MARK', label: 'View Content / Mark Complete' },
                  { value: 'RESOURCE_DOWNLOAD', label: 'Review & Download Material' },
                  { value: 'PASS_QUIZ', label: 'Pass Linked Assessment' },
                ]}
              />
            </div>

            <Textarea
              label="Lesson Description & Objectives"
              rows={2}
              placeholder="Summarize what learners should achieve in this lesson..."
              value={lessonDescription}
              onChange={(e) => setLessonDescription(e.target.value)}
            />

            <Textarea
              label="Lesson Objectives (One per line)"
              rows={2}
              placeholder="List specific outcomes for this lesson..."
              value={lessonObjectivesText}
              onChange={(e) => setLessonObjectivesText(e.target.value)}
            />

            {/* Dynamic Content Reference Input Based on Type */}
            {lessonContentType === 'ARTICLE' && (
              <Textarea
                label="Article Content"
                required
                rows={6}
                placeholder="Draft your lecture notes, guidelines, or markdown article content here..."
                value={lessonContentRef}
                onChange={(e) => setLessonContentRef(e.target.value)}
              />
            )}

            {lessonContentType === 'VIDEO' && (
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  Video Stream URL <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="url"
                  placeholder="https://example.com/lecture-video.mp4 or embed link"
                  value={lessonContentRef}
                  onChange={(e) => setLessonContentRef(e.target.value)}
                  required
                />
                <p className="text-[11px] text-slate-400">
                  Provide a valid HTTP or HTTPS video URL.
                </p>
              </div>
            )}

            {lessonContentType === 'LINK' && (
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  External Resource URL <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="url"
                  placeholder="https://docs.example.com/resource"
                  value={lessonContentRef}
                  onChange={(e) => setLessonContentRef(e.target.value)}
                  required
                />
                <p className="text-[11px] text-slate-400">
                  Provide a valid HTTP or HTTPS reference URL.
                </p>
              </div>
            )}

            {lessonContentType === 'DOCUMENT' && (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  Document / Learning Resource File <span className="text-rose-500">*</span>
                </label>

                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    className="hidden"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.txt"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingFile}
                    className="gap-2"
                  >
                    <Upload className="w-4 h-4 text-slate-500" />
                    {uploadingFile ? 'Uploading File...' : 'Upload Learning Material'}
                  </Button>

                  {uploadedFileName && (
                    <span className="text-xs font-medium text-emerald-700 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" />
                      {uploadedFileName}
                    </span>
                  )}
                </div>

                <div className="space-y-1 pt-1">
                  <label className="block text-[11px] text-slate-500">
                    File Reference / Storage Key
                  </label>
                  <Input
                    type="text"
                    value={lessonContentRef}
                    onChange={(e) => setLessonContentRef(e.target.value)}
                    placeholder="Upload a file above or enter manual reference path"
                    required
                  />
                </div>
              </div>
            )}

            {/* Publication State */}
            <div className="space-y-1 pt-2">
              <label className="block text-xs font-bold text-slate-700">
                Lesson Publication State
              </label>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="lessonStatus"
                    value="PUBLISHED"
                    checked={lessonStatus === 'PUBLISHED'}
                    onChange={() => setLessonStatus('PUBLISHED')}
                    className="text-amber-600 focus:ring-amber-500"
                  />
                  Published (Visible to enrolled students)
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="lessonStatus"
                    value="DRAFT"
                    checked={lessonStatus === 'DRAFT'}
                    onChange={() => setLessonStatus('DRAFT')}
                    className="text-amber-600 focus:ring-amber-500"
                  />
                  Draft (Hidden from students)
                </label>
              </div>
            </div>

            {editingLesson && (
              <div className="pt-3 border-t border-slate-200 space-y-2.5 text-xs">
                <p className="font-bold text-slate-800">
                  Supplementary Learning Resources ({editingLesson.resources?.length || 0})
                </p>
                {editingLesson.resources && editingLesson.resources.length > 0 && (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {editingLesson.resources.map((r) => (
                      <div key={r.id} className="p-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 truncate">{r.title}</p>
                          <p className="text-[10px] text-slate-400 truncate">{r.url}</p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => handleRemoveResource(r.id)}
                          className="text-rose-600 hover:bg-rose-50"
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Input
                    type="text"
                    placeholder="Resource title (e.g. Slides PDF)"
                    value={resourceTitle}
                    onChange={(e) => setResourceTitle(e.target.value)}
                  />
                  <Select
                    value={resourceType}
                    onChange={(e) => setResourceType(e.target.value as ResourceType)}
                    options={[
                      { value: 'LINK', label: 'Reference Link' },
                      { value: 'DOCUMENT', label: 'Document' },
                      { value: 'FILE', label: 'Uploaded File' },
                      { value: 'VIDEO', label: 'Supplementary Video' },
                    ]}
                  />
                  <Input
                    type="text"
                    placeholder="https://... or /api/v1/uploads/..."
                    value={resourceUrl}
                    onChange={(e) => setResourceUrl(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={handleAttachResource}
                    disabled={resourceSaving || !resourceTitle.trim() || !resourceUrl.trim()}
                  >
                    {resourceSaving ? 'Attaching...' : 'Attach Supplementary Resource'}
                  </Button>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-sky-600" />
                    <span>Upload File to Attach</span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file || !editingLesson) return;
                        setResourceSaving(true);
                        setError(null);
                        try {
                          const fd = new FormData();
                          fd.append('file', file);
                          if (courseId) fd.append('courseId', courseId);
                          fd.append('lessonId', editingLesson.id);
                          fd.append('category', 'LESSON_ATTACHMENT');
                          const upRes = await api.postFormData<any>('/api/v1/uploads/materials', fd);
                          const fileData = upRes?.file || upRes?.data?.file || upRes?.data || upRes;
                          const fileUrl = fileData?.downloadUrl || `/api/v1/uploads/files/${fileData?.fileId}/download`;
                          const res = await api.post<any>(`/api/v1/lessons/${editingLesson.id}/resources`, {
                            title: resourceTitle.trim() || file.name,
                            resourceType: 'FILE',
                            url: fileUrl,
                            mimeType: fileData?.mimeType,
                            fileSizeBytes: fileData?.sizeBytes,
                          });
                          const created = res?.resource || res?.data?.resource;
                          if (created) {
                            setEditingLesson({
                              ...editingLesson,
                              resources: [...(editingLesson.resources || []), created],
                            });
                          }
                          setResourceTitle('');
                          setResourceUrl('');
                          setSuccessMsg(`Uploaded and attached "${file.name}".`);
                          await fetchCourseData();
                        } catch (err: unknown) {
                          setError(err instanceof Error ? err.message : 'Failed to upload resource attachment.');
                        } finally {
                          setResourceSaving(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            )}
          </form>
        </Modal>
      )}

      {/* Delete Module Confirmation Modal with Cascading Warning */}
      {deleteModuleTarget && (
        <Modal
          isOpen={true}
          onClose={() => !deleteSubmitting && setDeleteModuleTarget(null)}
          title="Delete Module"
          size="md"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteModuleTarget(null)}
                disabled={deleteSubmitting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleDeleteModule}
                disabled={deleteSubmitting}
              >
                {deleteSubmitting ? 'Deleting...' : 'Delete Module and Lessons'}
              </Button>
            </div>
          }
        >
          <div className="space-y-3 py-2">
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-rose-900">
                  Cascading Deletion Warning
                </p>
                <p className="text-xs text-rose-700 leading-relaxed">
                  Deleting module <strong>"{deleteModuleTarget.title}"</strong> will permanently delete all {deleteModuleTarget.lessons?.length || 0} associated lesson(s) and learning materials within it.
                </p>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Lesson Confirmation Modal */}
      {deleteLessonTarget && (
        <Modal
          isOpen={true}
          onClose={() => !deleteSubmitting && setDeleteLessonTarget(null)}
          title="Delete Lesson"
          size="sm"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteLessonTarget(null)}
                disabled={deleteSubmitting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleDeleteLesson}
                disabled={deleteSubmitting}
              >
                {deleteSubmitting ? 'Deleting...' : 'Delete Lesson'}
              </Button>
            </div>
          }
        >
          <p className="text-xs text-slate-600 py-2 leading-relaxed">
            Are you sure you want to delete lesson <strong>"{deleteLessonTarget.title}"</strong>? This will remove its content and learning material records.
          </p>
        </Modal>
      )}

      <CompetencyMappingModal
        target={mappingTarget}
        onClose={() => setMappingTarget(null)}
      />
    </div>
  );
};
