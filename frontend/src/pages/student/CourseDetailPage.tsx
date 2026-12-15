import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Course, CourseApprovalStatus } from '../../types/lms';
import { formatApiErrorDiagnostic, normalizeCourseDetailPayload } from '../../utils/apiParsers';
import { getProgrammeTheme } from '../../utils/programmeTheme';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import {
  BookOpen,
  User as UserIcon,
  CheckCircle,
  Clock,
  Layers,
  ArrowLeft,
  ArrowRight,
  FileText,
  Video,
  Award,
  ChevronDown,
  ChevronUp,
  RotateCw,
  Edit,
  Paperclip,
} from 'lucide-react';

export const CourseDetailPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; diagnostic?: string } | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState(false);

  // Expanded modules state
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [adminReviewDecision, setAdminReviewDecision] = useState<CourseApprovalStatus>('APPROVED');
  const [adminReviewComment, setAdminReviewComment] = useState('');
  const [adminPublishNow, setAdminPublishNow] = useState(false);
  const [adminActionLoading, setAdminActionLoading] = useState(false);

  const backTarget =
    user?.role === 'ADMIN'
      ? { path: '/admin/courses', label: 'Back to Course Oversight' }
      : user?.role === 'INSTRUCTOR'
      ? { path: '/instructor/courses', label: 'Back to Assigned Courses' }
      : user
      ? { path: '/student/courses', label: 'Back to Course Catalogue' }
      : { path: '/courses', label: 'Back to Course Catalogue' };

  const fetchCourse = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<any>(`/api/v1/courses/${courseId}`);
      const courseData = normalizeCourseDetailPayload(res);
      setCourse(courseData);

      // Expand all modules by default
      if (courseData.modules) {
        const initialExpanded: Record<string, boolean> = {};
        courseData.modules.forEach((m) => {
          initialExpanded[m.id] = true;
        });
        setExpandedModules(initialExpanded);
      }
    } catch (err: unknown) {
      setError(formatApiErrorDiagnostic(err, 'Failed to load course details.'));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void fetchCourse();
  }, [fetchCourse]);

  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  const handleEnroll = async () => {
    if (!courseId) return;
    if (!user) {
      navigate('/login', { state: { from: `/courses/${courseId}` } });
      return;
    }
    setEnrolling(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.post(`/api/v1/courses/${courseId}/enroll`);
      setSuccessMsg('You are now enrolled in this course!');
      await fetchCourse();
    } catch (err: unknown) {
      setError(formatApiErrorDiagnostic(err, 'Enrollment failed.'));
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading course curriculum..." className="py-20" />;
  }

  if (error || !course) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate(backTarget.path)}
          >
            {backTarget.label}
          </Button>
          {user?.role === 'STUDENT' && (
            <Button variant="outline" size="sm" onClick={() => navigate('/student/my-courses')}>
              Go to My Enrolled Courses
            </Button>
          )}
        </div>
        <Alert variant="danger" title="Unable to Open Course">
          <div className="space-y-2">
            <p>{error?.message || 'Course not found or could not be loaded.'}</p>
            {error?.diagnostic && (
              <p className="text-[11px] font-mono opacity-80">Diagnostic: {error.diagnostic}</p>
            )}
            <div>
              <Button
                variant="outline"
                size="xs"
                icon={<RotateCw className="w-3.5 h-3.5" />}
                onClick={() => void fetchCourse()}
              >
                Retry
              </Button>
            </div>
          </div>
        </Alert>
      </div>
    );
  }

  const isEnrolled = Boolean(course.isEnrolled ?? course.enrollment?.isEnrolled);
  const hasContentAccess = Boolean(course.enrollment?.hasContentAccess ?? isEnrolled);
  const isReadOnlyArchive = Boolean(
    course.isReadOnlyArchive ??
      course.enrollment?.isReadOnlyArchive ??
      course.publicationStatus === 'ARCHIVED'
  );
  const isStaff = user?.role === 'ADMIN' || user?.role === 'INSTRUCTOR';
  const modules = course.modules || [];
  const totalLessons = modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0);
  const progressPercentage = course.enrollment?.progressPercentage ?? 0;
  const completedLessonsCount = course.enrollment?.completedLessonsCount ?? 0;

  return (
    <div className="space-y-8">
      {/* Back & Staff Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          icon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate(backTarget.path)}
        >
          {backTarget.label}
        </Button>

        {isStaff && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              icon={<Layers className="w-3.5 h-3.5 text-indigo-600" />}
              onClick={() => navigate(`/instructor/courses/${course.id}/curriculum`)}
            >
              Manage Curriculum
            </Button>
            <Button
              variant="outline"
              size="xs"
              icon={<Edit className="w-3.5 h-3.5 text-slate-600" />}
              onClick={() => navigate(`/instructor/courses/${course.id}/edit`)}
            >
              Edit Course
            </Button>
          </div>
        )}
      </div>

      {successMsg && (
        <Alert variant="success" onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}

      {isReadOnlyArchive && (
        <Alert variant="warning" title="Archived Course (Read-Only Review)">
          This course has been archived. Your enrollment history and published learning materials remain accessible for review, and new enrollments are closed.
        </Alert>
      )}

      {/* Hero Overview Card */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-sky-950 rounded-2xl p-6 sm:p-10 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {course.examCode && (
                <span className="px-2.5 py-0.5 rounded-md text-xs font-mono font-bold bg-amber-400 text-slate-950">
                  {course.examCode}
                </span>
              )}
              {course.programme ? (
                (() => {
                  const progTheme = getProgrammeTheme(course.programme.id, course.programme.code || course.programme.title);
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          user?.role === 'STUDENT'
                            ? `/student/programmes/${course.programme!.id}`
                            : user?.role === 'ADMIN'
                              ? `/admin/programmes/${course.programme!.id}`
                              : `/programmes/${course.programme!.id}`
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border transition-opacity hover:opacity-90 ${progTheme.badgeClass}`}
                    >
                      <span className={`w-2 h-2 rounded-full ${progTheme.dotClass}`} aria-hidden="true" />
                      {course.programme.title}
                    </button>
                  );
                })()
              ) : (
                <Badge variant="info" size="sm" className="bg-sky-600/60 text-sky-100 border-sky-400/30">
                  Employability Curriculum
                </Badge>
              )}
              {course.certificationLevel && (
                <Badge variant="outline" size="sm" className="border-sky-400/40 text-sky-200">
                  {course.certificationLevel}
                </Badge>
              )}
              {course.publicationStatus && (
                <Badge
                  variant={
                    course.publicationStatus === 'PUBLISHED'
                      ? 'success'
                      : course.publicationStatus === 'ARCHIVED'
                      ? 'warning'
                      : 'outline'
                  }
                  size="sm"
                >
                  {course.publicationStatus}
                </Badge>
              )}
              {course.visibility && course.visibility !== 'PUBLIC' && (
                <Badge variant="outline" size="sm" className="border-slate-500 text-slate-100">
                  {course.visibility.replace(/_/g, ' ')}
                </Badge>
              )}
              {course.category && (
                <Badge variant="outline" size="sm" className="border-slate-500 text-slate-100">
                  {course.category}
                </Badge>
              )}
              {course.difficultyLevel && (
                <Badge variant="outline" size="sm" className="border-slate-500 text-slate-100">
                  {course.difficultyLevel}
                </Badge>
              )}
              {course.estimatedDurationMinutes && (
                <Badge variant="outline" size="sm" className="border-slate-500 text-slate-100">
                  ~{course.estimatedDurationMinutes} mins
                </Badge>
              )}
              {isEnrolled && (
                <Badge variant="success" size="sm" className="bg-emerald-600/60 text-emerald-100 border-emerald-400/30">
                  <CheckCircle className="w-3 h-3 mr-1 inline" />
                  {course.enrollment?.status === 'COMPLETED' ? 'Completed' : 'Active Enrollment'}
                </Badge>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              {course.title}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {course.description}
            </p>

            {/* Quick Metadata Badges */}
            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-sky-400" />
                <span>Instructor: <strong className="text-white">{course.instructor?.name || 'TGL Trainer'}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-sky-400" />
                <span>{modules.length} {modules.length === 1 ? 'Module' : 'Modules'} ({totalLessons} {totalLessons === 1 ? 'Lesson' : 'Lessons'})</span>
              </div>
              {course.quizzes && course.quizzes.length > 0 && (
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-400" />
                  <span>{course.quizzes.length} Knowledge Assessments</span>
                </div>
              )}
            </div>
          </div>

          {/* Action Callout Box */}
          <div className="lg:shrink-0 bg-white/10 backdrop-blur-md rounded-xl p-6 border border-white/15 w-full lg:w-80 space-y-4">
            <div className="text-center sm:text-left">
              <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block">
                Access Level
              </span>
              <p className="text-lg font-bold text-white mt-0.5">
                {hasContentAccess
                  ? isReadOnlyArchive
                    ? 'Read-Only Review Access'
                    : 'Full Access Granted'
                  : isReadOnlyArchive
                  ? 'Archived · Enrollment Closed'
                  : 'Open for Enrollment'}
              </p>
            </div>

            {isEnrolled && (
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-slate-200 font-semibold">
                  <span>Progress</span>
                  <span>{completedLessonsCount}/{totalLessons} ({progressPercentage}%)</span>
                </div>
                <div className="w-full h-2 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className="h-2 bg-emerald-400 rounded-full transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, progressPercentage))}%` }}
                  />
                </div>
              </div>
            )}

            {hasContentAccess ? (
              <Button
                variant="primary"
                size="md"
                fullWidth
                icon={<ArrowRight className="w-4 h-4" />}
                onClick={() =>
                  isStaff && !isEnrolled
                    ? navigate(`/instructor/courses/${course.id}/curriculum`)
                    : navigate(`/student/learn/${course.id}`)
                }
              >
                {isStaff && !isEnrolled
                  ? 'Open Curriculum Builder'
                  : isReadOnlyArchive || course.enrollment?.status === 'COMPLETED'
                  ? 'Review Materials'
                  : 'Go to Learning Hub'}
              </Button>
            ) : course.programmeApprovalRequired && course.programmeId ? (
              <Button
                variant="primary"
                size="md"
                fullWidth
                icon={<ArrowRight className="w-4 h-4" />}
                onClick={() => navigate(`/student/programmes/${course.programmeId}`)}
              >
                Request Programme Approval
              </Button>
            ) : (
              <Button
                variant="primary"
                size="md"
                fullWidth
                isLoading={enrolling}
                disabled={isReadOnlyArchive}
                onClick={handleEnroll}
              >
                {isReadOnlyArchive ? 'Enrollments Closed' : user ? 'Enroll Now' : 'Sign In to Enroll'}
              </Button>
            )}

            <p className="text-[11px] text-slate-400 text-center leading-normal">
              Includes access to interactive learning modules, videos, and 24/7 AI-powered academic assistance.
            </p>
          </div>
        </div>
      </div>

      {/* Administrative Review & Lifecycle Controls (Admin Inspection View) */}
      {user?.role === 'ADMIN' && (
        <Card className="border-indigo-200 bg-indigo-50/40">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm text-indigo-950">
                  Administrator Course Review &amp; Publication Governance
                </CardTitle>
                <CardDescription className="text-xs text-indigo-800">
                  Lifecycle State: <strong>{course.lifecycleStatus || course.publicationStatus}</strong> • Approval:{' '}
                  <strong>{course.approvalStatus || 'NONE'}</strong>
                  {course.submittedForApprovalAt
                    ? ` • Submitted ${new Date(course.submittedForApprovalAt).toLocaleString()}`
                    : ''}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {course.publicationStatus === 'DRAFT' && course.approvalStatus === 'APPROVED' && (
                  <Button
                    size="xs"
                    variant="primary"
                    disabled={adminActionLoading}
                    onClick={async () => {
                      setAdminActionLoading(true);
                      setError(null);
                      try {
                        await api.post(`/api/v1/courses/${course.id}/publish`);
                        setSuccessMsg(`Course "${course.title}" published to student catalogue.`);
                        await fetchCourse();
                      } catch (err: unknown) {
                        setError(formatApiErrorDiagnostic(err, 'Failed to publish course.'));
                      } finally {
                        setAdminActionLoading(false);
                      }
                    }}
                  >
                    Publish Course
                  </Button>
                )}
                {course.publicationStatus === 'PUBLISHED' && (
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={adminActionLoading}
                    onClick={async () => {
                      setAdminActionLoading(true);
                      setError(null);
                      try {
                        await api.post(`/api/v1/courses/${course.id}/unpublish`);
                        setSuccessMsg(`Course "${course.title}" unpublished to draft.`);
                        await fetchCourse();
                      } catch (err: unknown) {
                        setError(formatApiErrorDiagnostic(err, 'Failed to unpublish course.'));
                      } finally {
                        setAdminActionLoading(false);
                      }
                    }}
                  >
                    Unpublish
                  </Button>
                )}
                {course.publicationStatus !== 'ARCHIVED' && (
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={adminActionLoading}
                    onClick={async () => {
                      setAdminActionLoading(true);
                      setError(null);
                      try {
                        await api.post(`/api/v1/courses/${course.id}/archive`);
                        setSuccessMsg(`Course "${course.title}" archived.`);
                        await fetchCourse();
                      } catch (err: unknown) {
                        setError(formatApiErrorDiagnostic(err, 'Failed to archive course.'));
                      } finally {
                        setAdminActionLoading(false);
                      }
                    }}
                  >
                    Archive
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Select
                label="Review Decision"
                value={adminReviewDecision}
                onChange={(e) => setAdminReviewDecision(e.target.value as CourseApprovalStatus)}
                options={[
                  { value: 'APPROVED', label: 'APPROVE — Meets quality standards' },
                  { value: 'CHANGES_REQUESTED', label: 'REQUEST REVISIONS — Return to Trainer' },
                  { value: 'REJECTED', label: 'REJECT — Decline submission' },
                ]}
              />
              <div className="md:col-span-2">
                <Textarea
                  label="Review Comments (Required for Rejection / Revision Requests)"
                  rows={2}
                  value={adminReviewComment}
                  onChange={(e) => setAdminReviewComment(e.target.value)}
                  placeholder="Enter review findings or required curriculum changes..."
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {adminReviewDecision === 'APPROVED' ? (
                <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adminPublishNow}
                    onChange={(e) => setAdminPublishNow(e.target.checked)}
                  />
                  Publish immediately upon approval
                </label>
              ) : (
                <span />
              )}
              <Button
                size="xs"
                variant={adminReviewDecision === 'REJECTED' ? 'danger' : 'primary'}
                disabled={adminActionLoading}
                onClick={async () => {
                  if (
                    (adminReviewDecision === 'REJECTED' || adminReviewDecision === 'CHANGES_REQUESTED') &&
                    adminReviewComment.trim().length < 3
                  ) {
                    setError({ message: 'Please provide review comments explaining rejection or requested revisions.' });
                    return;
                  }
                  setAdminActionLoading(true);
                  setError(null);
                  try {
                    await api.post(`/api/v1/courses/${course.id}/review`, {
                      decision: adminReviewDecision,
                      feedback: adminReviewComment.trim() || undefined,
                      publishImmediately: adminReviewDecision === 'APPROVED' && adminPublishNow,
                    });
                    setSuccessMsg(`Review decision (${adminReviewDecision}) saved.`);
                    setAdminReviewComment('');
                    await fetchCourse();
                  } catch (err: unknown) {
                    setError(formatApiErrorDiagnostic(err, 'Failed to submit course review.'));
                  } finally {
                    setAdminActionLoading(false);
                  }
                }}
              >
                {adminActionLoading ? 'Saving Review...' : 'Record Review Decision'}
              </Button>
            </div>

            {course.reviewHistory && course.reviewHistory.length > 0 && (
              <div className="pt-2 border-t border-indigo-200/70 space-y-1.5">
                <p className="font-bold text-indigo-950">Approval &amp; Status History</p>
                {course.reviewHistory.slice(0, 6).map((ev) => (
                  <div key={ev.id} className="p-2 rounded bg-white border border-indigo-100 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-900">{ev.action.replace('_', ' ')}</span>{' '}
                      <span className="text-slate-500">by {ev.actorName || 'User'}</span>
                      {ev.comments && <p className="text-slate-700 mt-0.5">{ev.comments}</p>}
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {new Date(ev.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Programme Approval Lock Notice */}
      {course.programmeApprovalRequired && (
        <Alert variant="warning" title="Programme Enrollment Approval Required">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs">
              This course belongs to <strong>{course.programme?.title || 'a certification programme'}</strong> (status:{' '}
              <strong>{(course.programmeEnrollmentStatus || 'NOT_ENROLLED').replace(/_/g, ' ')}</strong>). Courses,
              modules, lessons, assessments, and materials remain locked until an Administrator approves your programme enrollment request.
            </span>
            {course.programmeId && (
              <Button
                variant="primary"
                size="xs"
                className="shrink-0"
                onClick={() => navigate(`/student/programmes/${course.programmeId}`)}
              >
                Go to Programme Page
              </Button>
            )}
          </div>
        </Alert>
      )}

      {/* Course Learning Objectives, Skills & Prerequisites */}
      {((course.learningObjectives && course.learningObjectives.length > 0) ||
        (course.skillsCovered && course.skillsCovered.length > 0) ||
        course.prerequisites) && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {course.learningObjectives && course.learningObjectives.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">What You Will Learn</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                  {course.learningObjectives.map((obj, idx) => (
                    <li key={idx}>{obj}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          {((course.skillsCovered && course.skillsCovered.length > 0) ||
            (course.competencyMappings && course.competencyMappings.length > 0)) && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Skill Outcomes &amp; Competencies</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {course.skillsCovered && course.skillsCovered.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {course.skillsCovered.map((skill, idx) => (
                      <Badge key={idx} variant="info" size="sm">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                )}
                {course.competencyMappings && course.competencyMappings.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase">Employability Competencies</p>
                    <div className="flex flex-wrap gap-1.5">
                      {course.competencyMappings.map((cm) => (
                        <Badge key={cm.id} variant="outline" size="sm">
                          {cm.competency.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
          {course.prerequisites && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  {course.certificationTitle
                    ? `Certification Alignment & Prerequisites (${course.examCode || ''})`
                    : 'Prerequisites'}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {course.certificationTitle && (
                  <p className="text-xs font-semibold text-sky-800">
                    Aligns to: {course.certificationTitle}
                    {course.certificationType ? ` • ${course.certificationType}` : ''}
                  </p>
                )}
                <p className="text-xs text-slate-700 leading-relaxed">{course.prerequisites}</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Curriculum Syllabus & Modules Section */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-sky-600" />
              Curriculum Syllabus
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Explore the structured modules, lessons, and learning resources included in this course.
            </p>
          </div>

          <div className="text-xs font-semibold text-slate-600">
            {modules.length} {modules.length === 1 ? 'Module' : 'Modules'} • {totalLessons} {totalLessons === 1 ? 'Lesson' : 'Lessons'}
          </div>
        </div>

        {modules.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-xs text-slate-500">
              No syllabus modules have been published for this course yet.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {modules.map((module, mIdx) => {
              const isExpanded = Boolean(expandedModules[module.id]);
              const lessons = module.lessons || [];

              return (
                <div
                  key={module.id}
                  className="border border-slate-200 rounded-xl bg-white overflow-hidden shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => toggleModule(module.id)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left bg-slate-50/70 hover:bg-slate-100/70 transition-colors"
                    aria-expanded={isExpanded}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-xs shrink-0">
                        {mIdx + 1}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {module.title}
                        </h3>
                        {module.description && (
                          <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                            {module.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500 shrink-0">
                      {module.estimatedDurationMinutes && (
                        <span>{module.estimatedDurationMinutes}m</span>
                      )}
                      <span>{lessons.length} {lessons.length === 1 ? 'lesson' : 'lessons'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="divide-y divide-slate-100 px-5 py-2">
                      {module.learningObjectives && module.learningObjectives.length > 0 && (
                        <div className="py-2.5 text-[11px] text-slate-600 bg-sky-50/40 -mx-5 px-5">
                          <span className="font-bold text-slate-700 mr-1.5">Module Outcomes:</span>
                          {module.learningObjectives.join(' • ')}
                        </div>
                      )}
                      {lessons.length === 0 ? (
                        <p className="py-3 text-xs text-slate-400 italic">
                          No lessons published under this module.
                        </p>
                      ) : (
                        lessons.map((lesson, lIdx) => (
                          <div
                            key={lesson.id}
                            className="py-3 flex flex-wrap items-center justify-between gap-4 text-xs"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span className="text-slate-400 font-mono text-[11px] w-6 shrink-0">
                                {mIdx + 1}.{lIdx + 1}
                              </span>

                              {lesson.contentType === 'VIDEO' ? (
                                <Video className="w-4 h-4 text-indigo-500 shrink-0" />
                              ) : lesson.contentType === 'DOCUMENT' ? (
                                <FileText className="w-4 h-4 text-amber-500 shrink-0" />
                              ) : (
                                <BookOpen className="w-4 h-4 text-sky-500 shrink-0" />
                              )}

                              <div className="min-w-0">
                                <span className="font-medium text-slate-800 block truncate">
                                  {lesson.title}
                                </span>
                                {lesson.description && (
                                  <span className="text-[11px] text-slate-500 block line-clamp-1">
                                    {lesson.description}
                                  </span>
                                )}
                                {Array.isArray(lesson.resources) && lesson.resources.length > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 mt-0.5">
                                    <Paperclip className="w-3 h-3" />
                                    {lesson.resources.length} learning {lesson.resources.length === 1 ? 'resource' : 'resources'}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {lesson.activityType && (
                                <Badge variant="info" size="sm" className="text-[10px]">
                                  {lesson.activityType.replace(/_/g, ' ')}
                                </Badge>
                              )}
                              {lesson.durationMinutes && (
                                <span className="text-[11px] text-slate-400">{lesson.durationMinutes}m</span>
                              )}
                              <Badge variant="outline" size="sm" className="capitalize text-[10px]">
                                {lesson.contentType.toLowerCase()}
                              </Badge>

                              {hasContentAccess && (
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() =>
                                    navigate(`/student/learn/${course.id}/lessons/${lesson.id}`)
                                  }
                                >
                                  View
                                </Button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quizzes, Assessments & Practical Assignments Card */}
      {((course.quizzes && course.quizzes.length > 0) ||
        (course.assignments && course.assignments.length > 0)) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-500" />
              Assessments, Knowledge Checks &amp; Practical Exercises
            </CardTitle>
            <CardDescription>
              Formative knowledge checks, scenario-based readiness exams (protected answers hidden until submission), and graded practical deliverables.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100">
            {(course.quizzes || []).map((quiz) => (
              <div
                key={quiz.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">{quiz.title}</h4>
                  <p className="text-slate-500 text-xs mt-0.5 line-clamp-1">
                    {quiz.instructions || 'Scenario and concept validation quiz'}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-slate-500 mt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {quiz.timeLimitMinutes > 0 ? `${quiz.timeLimitMinutes} mins` : 'Untimed'}
                    </span>
                    <span>Max Attempts: {quiz.maxAttempts || 'Unlimited'}</span>
                    {(quiz as any)._count?.questions !== undefined && (
                      <span>{(quiz as any)._count.questions} Questions</span>
                    )}
                    {(quiz as any).passingPercentage !== undefined && (
                      <span>Pass: {(quiz as any).passingPercentage}%</span>
                    )}
                  </div>
                </div>

                <div>
                  {isEnrolled ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate(`/student/quizzes/${quiz.id}`)}
                    >
                      Take Assessment
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled
                      title="Enroll to unlock this assessment"
                    >
                      Locked
                    </Button>
                  )}
                </div>
              </div>
            ))}
            {(course.assignments || []).map((assign) => (
              <div
                key={assign.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="info" size="sm">Practical Assignment</Badge>
                    <h4 className="font-bold text-slate-900 text-sm">{assign.title}</h4>
                  </div>
                  {assign.instructions && (
                    <p className="text-slate-500 text-xs mt-1 line-clamp-2">{assign.instructions}</p>
                  )}
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Max Score: {assign.maxScore ?? 100} pts
                  </span>
                </div>
                {isEnrolled ? (
                  <Button variant="outline" size="sm" onClick={() => navigate(`/student/learn/${course.id}`)}>
                    Open Workspace
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" disabled>
                    Enroll to Submit
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
