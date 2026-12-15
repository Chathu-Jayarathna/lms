import React, { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { ProgrammeEnrollmentItem, StudentPersonalizationDashboard } from '../../types/lms';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Alert,
  EmptyState,
  ErrorState,
  SkeletonKPI,
  HorizontalBarChart,
  RadialProgress,
} from '../../components/ui';
import { makeKeyboardClickableProps } from '../../utils/apiParsers';
import { getProgrammeTheme } from '../../utils/programmeTheme';
import {
  GraduationCap,
  BookOpen,
  Sparkles,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  BarChart3,
  Bookmark,
  History,
  Bell,
  PlayCircle,
  ClipboardList,
  Layers,
  Megaphone,
  Calendar,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

interface StudentDashboardData {
  summary: {
    enrolledCoursesCount: number;
    completedCoursesCount: number;
    inProgressCoursesCount?: number;
    approvedProgrammesCount?: number;
    pendingAssignmentsCount?: number;
    upcomingQuizzesCount?: number;
    overallCompletionRate: number;
    quizzesAttemptedCount: number;
    averageQuizScorePercentage: number;
  };
  lastStudied?: {
    courseId: string;
    courseTitle: string;
    programmeId?: string | null;
    programmeTitle?: string | null;
    lessonId?: string | null;
    lessonTitle?: string | null;
    completionPercentage?: number;
    completedLessons?: number;
    totalLessons?: number;
    lastAccessedAt: string;
  } | null;
  bookmarks?: Array<{
    id: string;
    lessonId: string;
    courseId: string;
    lesson?: { id: string; title: string };
    course?: { id: string; title: string };
  }>;
  studyHistory?: Array<{
    id: string;
    title: string;
    activityType: string;
    createdAt: string;
    courseId?: string | null;
    lessonId?: string | null;
  }>;
  unreadNotificationsCount?: number;
  recentNotifications?: Array<{
    id: string;
    type: string;
    title: string;
    content: string;
    isRead: boolean;
    actionUrl?: string | null;
    courseId?: string | null;
    createdAt: string;
  }>;
  recentAnnouncements?: Array<{
    id: string;
    title: string;
    content: string;
    courseId?: string | null;
    createdAt: string;
  }>;
  upcomingAssignments?: Array<{
    id: string;
    title: string;
    dueDate?: string | null;
    maxScore: number;
    courseId: string;
    courseTitle: string;
    programmeId?: string | null;
    programmeTitle?: string | null;
    submissionStatus: string;
  }>;
  upcomingAssessments?: Array<{
    id: string;
    title: string;
    timeLimitMinutes: number;
    passingPercentage: number;
    availableUntil?: string | null;
    attemptsUsed: number;
    maxAttempts: number;
    courseId: string;
    courseTitle: string;
    programmeId?: string | null;
    programmeTitle?: string | null;
  }>;
  programmeEnrollments?: ProgrammeEnrollmentItem[];
  approvedProgrammeIds?: string[];
  programmeEnrollmentSummary?: {
    total: number;
    approvedCount: number;
    pendingCount: number;
    rejectedCount: number;
    hasApprovedProgramme: boolean;
  };
  courses: Array<{
    courseId: string;
    courseTitle: string;
    description?: string;
    examCode?: string | null;
    certificationTitle?: string | null;
    programmeId?: string | null;
    programmeTitle?: string | null;
    programmeCode?: string | null;
    modulesCount?: number;
    instructorName: string;
    totalLessons: number;
    completedLessons: number;
    completionPercentage: number;
    isCompleted: boolean;
    isArchived?: boolean;
  }>;
}

interface MappedDashboardCourse {
  courseId: string;
  courseTitle: string;
  description: string;
  examCode: string | null;
  certificationTitle: string | null;
  programmeId: string | null;
  programmeTitle: string;
  programmeCode: string | null;
  modulesCount: number;
  instructorName: string;
  totalLessons: number;
  completedLessons: number;
  completionPercentage: number;
  isCompleted: boolean;
  isArchived?: boolean;
}

export const StudentDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [personalization, setPersonalization] = useState<StudentPersonalizationDashboard | null>(null);
  const [includeDismissed, setIncludeDismissed] = useState(false);
  const [aiBrief, setAiBrief] = useState<{ source: string; narrative: string } | null>(null);
  const [loadingBrief, setLoadingBrief] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPersonalization = useCallback(async (showDismissed: boolean) => {
    try {
      const pRes = await api.get<any>(
        `/api/v1/student/recommendations?includeDismissed=${showDismissed ? 'true' : 'false'}`
      );
      const payload = pRes?.data || pRes;
      if (payload && Array.isArray(payload.recommendedCourses)) {
        setPersonalization(payload as StudentPersonalizationDashboard);
      }
    } catch {
      // Non-blocking fallback
    }
  }, []);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<StudentDashboardData>('/api/v1/student/dashboard');
      setData(res);
      await fetchPersonalization(includeDismissed);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch dashboard metrics');
    } finally {
      setLoading(false);
    }
  }, [fetchPersonalization, includeDismissed]);

  const handleDismissRecommendation = async (key: string, type: string) => {
    try {
      await api.post('/api/v1/student/recommendations/dismiss', {
        recommendationKey: key,
        recommendationType: type,
      });
      await fetchPersonalization(includeDismissed);
    } catch {
      // Non-fatal
    }
  };

  const handleRestoreRecommendation = async (key: string) => {
    try {
      await api.delete(`/api/v1/student/recommendations/dismiss/${encodeURIComponent(key)}`);
      await fetchPersonalization(includeDismissed);
    } catch {
      // Non-fatal
    }
  };

  const handleGenerateBrief = async () => {
    setLoadingBrief(true);
    try {
      const res = await api.post<any>('/api/v1/student/recommendations/ai-brief', {});
      const b = res?.brief || res?.data?.brief;
      if (b?.narrative) setAiBrief(b);
    } catch {
      // Non-fatal
    } finally {
      setLoadingBrief(false);
    }
  };

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  if (loading) {
    return (
      <div className="space-y-8 py-4">
        <div className="h-44 rounded-2xl bg-slate-200 animate-pulse" />
        <SkeletonKPI count={4} />
      </div>
    );
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Could Not Load Dashboard"
        message={error}
        onRetry={fetchDashboard}
      />
    );
  }

  const rawSummary = (data as any)?.summary || (data as any)?.overview;
  const rawCourses = (data as any)?.courses || (data as any)?.enrolledCourses || [];
  const courses: MappedDashboardCourse[] = rawCourses.map((c: any) => ({
    courseId: c.courseId || c.id || '',
    courseTitle: c.courseTitle || c.title || 'Course',
    description: c.description || c.course?.description || '',
    examCode: c.examCode || c.course?.examCode || null,
    certificationTitle: c.certificationTitle || c.course?.certificationTitle || null,
    programmeId: c.programmeId ?? c.course?.programmeId ?? c.course?.programme?.id ?? null,
    programmeTitle: c.programmeTitle || c.course?.programme?.title || 'Certification Pathway',
    programmeCode: c.programmeCode || c.course?.programme?.code || null,
    modulesCount: c.modulesCount ?? (Array.isArray(c.course?.modules) ? c.course.modules.length : 0),
    instructorName: c.instructorName || c.instructor?.name || 'TGL Instructor',
    totalLessons: c.totalLessons ?? c.totalLessonsCount ?? 0,
    completedLessons: c.completedLessons ?? c.completedLessonsCount ?? 0,
    completionPercentage: c.completionPercentage ?? c.progressPercentage ?? 0,
    isCompleted: Boolean(
      c.isCompleted ?? (c.status === 'COMPLETED' || (c.completionPercentage ?? c.progressPercentage ?? 0) >= 100)
    ),
    isArchived: Boolean(c.isArchived ?? c.publicationStatus === 'ARCHIVED'),
  }));

  const programmeEnrollments: ProgrammeEnrollmentItem[] = Array.isArray((data as any)?.programmeEnrollments)
    ? (data as any).programmeEnrollments
    : [];
  const progSummary = (data as any)?.programmeEnrollmentSummary || {
    total: programmeEnrollments.length,
    approvedCount: programmeEnrollments.filter((p) => p.status === 'APPROVED').length,
    pendingCount: programmeEnrollments.filter((p) => p.status === 'PENDING').length,
    rejectedCount: programmeEnrollments.filter((p) => p.status === 'REJECTED').length,
    hasApprovedProgramme: programmeEnrollments.some((p) => p.status === 'APPROVED'),
  };

  const approvedProgrammes = programmeEnrollments.filter((p) => p.status === 'APPROVED');
  const inProgressCount =
    rawSummary?.inProgressCoursesCount ?? courses.filter((c) => !c.isCompleted).length;
  const completedCount =
    rawSummary?.completedCoursesCount ?? courses.filter((c) => c.isCompleted).length;

  const upcomingAssignments = Array.isArray((data as any)?.upcomingAssignments)
    ? (data as any).upcomingAssignments
    : [];
  const upcomingAssessments = Array.isArray((data as any)?.upcomingAssessments)
    ? (data as any).upcomingAssessments
    : [];
  const recentNotifications = Array.isArray((data as any)?.recentNotifications)
    ? (data as any).recentNotifications
    : [];
  const recentAnnouncements = Array.isArray((data as any)?.recentAnnouncements)
    ? (data as any).recentAnnouncements
    : [];

  const summary = {
    enrolledCoursesCount: rawSummary?.enrolledCoursesCount ?? courses.length,
    completedCoursesCount: completedCount,
    inProgressCoursesCount: inProgressCount,
    approvedProgrammesCount: rawSummary?.approvedProgrammesCount ?? progSummary.approvedCount,
    pendingAssignmentsCount: rawSummary?.pendingAssignmentsCount ?? upcomingAssignments.length,
    upcomingQuizzesCount: rawSummary?.upcomingQuizzesCount ?? upcomingAssessments.length,
    overallCompletionRate: rawSummary?.overallCompletionRate ?? 0,
    quizzesAttemptedCount: rawSummary?.quizzesAttemptedCount ?? rawSummary?.totalQuizzesAttempted ?? 0,
    averageQuizScorePercentage: rawSummary?.averageQuizScorePercentage ?? rawSummary?.averageQuizScore ?? 0,
  };

  const lastStudied = (data as any)?.lastStudied;

  return (
    <div className="space-y-8">
      {error && (
        <Alert variant="warning" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* A. WELCOME SECTION */}
      <section aria-labelledby="welcome-heading">
        <div className="bg-gradient-to-r from-slate-900 via-sky-900 to-indigo-900 rounded-2xl p-6 sm:p-8 text-white shadow-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-3xl space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info" size="sm" className="bg-sky-500/25 text-sky-100 border-sky-400/40">
                  Student Learning Portal
                </Badge>
                {approvedProgrammes.slice(0, 3).map((pe) => {
                  const theme = getProgrammeTheme(pe.programmeId, pe.programme?.code || pe.programme?.title);
                  return (
                    <span
                      key={pe.programmeId}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${theme.badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${theme.dotClass}`} aria-hidden="true" />
                      {pe.programme?.title || 'Approved Programme'}
                    </span>
                  );
                })}
              </div>

              <h1 id="welcome-heading" className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Welcome back, {user?.name || 'Learner'}!
              </h1>
              <p className="text-sky-100/90 text-xs sm:text-sm leading-relaxed">
                {progSummary.hasApprovedProgramme
                  ? `You are approved across ${progSummary.approvedCount} programme${progSummary.approvedCount === 1 ? '' : 's'} with ${summary.inProgressCoursesCount} active course${summary.inProgressCoursesCount === 1 ? '' : 's'}. Keep building job-ready employability and Microsoft certification skills.`
                  : 'Browse available certification programmes and submit an enrollment request. Courses, assessments, and study resources unlock after Administrator approval.'}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                {!progSummary.hasApprovedProgramme ? (
                  <Button
                    size="sm"
                    variant="primary"
                    className="bg-white text-sky-900 hover:bg-sky-50 font-semibold"
                    onClick={() => navigate('/student/programmes')}
                  >
                    Browse Programmes &amp; Request Enrollment
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="primary"
                    className="bg-white text-sky-900 hover:bg-sky-50 font-semibold"
                    onClick={() => navigate('/student/my-courses')}
                  >
                    My Enrolled Courses
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="border-white/35 bg-transparent text-white hover:bg-white/10"
                  onClick={() => navigate('/student/courses')}
                >
                  Course Catalogue
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-white/35 bg-transparent text-white hover:bg-white/10"
                  onClick={() => navigate('/student/progress')}
                >
                  Grades &amp; Progress
                </Button>
              </div>
            </div>

            {recentAnnouncements.length > 0 && (
              <div className="lg:w-80 bg-white/10 border border-white/15 rounded-xl p-4 space-y-2 shrink-0">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-200">
                  <span className="inline-flex items-center gap-1.5">
                    <Megaphone className="w-4 h-4" />
                    Latest Announcement
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('/student/notifications')}
                    className="text-[11px] text-sky-200 hover:underline"
                  >
                    View all
                  </button>
                </div>
                <p className="text-xs font-semibold text-white line-clamp-1">
                  {recentAnnouncements[0].title}
                </p>
                <p className="text-[11px] text-sky-100/80 line-clamp-2 leading-relaxed">
                  {recentAnnouncements[0].content}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* B. LEARNING OVERVIEW */}
      <section aria-labelledby="overview-heading" className="space-y-3">
        <h2 id="overview-heading" className="text-base font-bold text-slate-900 tracking-tight">
          Learning Overview
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Approved Programmes</p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {summary.approvedProgrammesCount}
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  {progSummary.pendingCount > 0 ? `${progSummary.pendingCount} pending review` : 'Active learning tracks'}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Enrolled Courses</p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {summary.enrolledCoursesCount}
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  {summary.inProgressCoursesCount} active · {summary.completedCoursesCount} completed
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Overall Completion</p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {Math.round(summary.overallCompletionRate)}%
                </h3>
                <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                  <TrendingUp className="w-3 h-3" /> Avg quiz: {Math.round(summary.averageQuizScorePercentage)}%
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Upcoming Work</p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {summary.pendingAssignmentsCount + summary.upcomingQuizzesCount}
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  {summary.pendingAssignmentsCount} assignments · {summary.upcomingQuizzesCount} quizzes
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <ClipboardList className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* C. CONTINUE LEARNING */}
      {lastStudied?.courseId && (() => {
        const resumeTheme = getProgrammeTheme(lastStudied.programmeId, lastStudied.programmeTitle);
        const resumeTarget = lastStudied.lessonId
          ? `/student/learn/${lastStudied.courseId}/lessons/${lastStudied.lessonId}`
          : `/student/learn/${lastStudied.courseId}`;
        return (
          <section aria-labelledby="continue-heading">
            <Card className={`overflow-hidden border-slate-200 ${resumeTheme.borderAccentClass}`}>
              <CardContent className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      id="continue-heading"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 uppercase tracking-wider"
                    >
                      <PlayCircle className="w-4 h-4" />
                      Resume Study Session
                    </span>
                    {lastStudied.programmeTitle && (
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${resumeTheme.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${resumeTheme.dotClass}`} aria-hidden="true" />
                        {lastStudied.programmeTitle}
                      </span>
                    )}
                  </div>
                  <h2 id="continue-heading" className="text-lg font-extrabold text-slate-900 truncate">
                    {lastStudied.courseTitle}
                  </h2>
                  <p className="text-xs text-slate-600">
                    {lastStudied.lessonTitle
                      ? `Last accessed lesson: ${lastStudied.lessonTitle}`
                      : 'Pick up right where you left off in your course curriculum.'}
                  </p>
                  <div className="max-w-md space-y-1 pt-1">
                    <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                      <span>
                        {lastStudied.completedLessons ?? 0} of {lastStudied.totalLessons ?? 0} lessons completed
                      </span>
                      <span className="tabular-nums text-slate-900">
                        {Math.round(lastStudied.completionPercentage ?? 0)}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-2 rounded-full ${resumeTheme.progressFillClass}`}
                        style={{
                          width: `${Math.min(100, Math.max(0, lastStudied.completionPercentage ?? 0))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/student/courses/${lastStudied.courseId}`)}
                  >
                    Course Details
                  </Button>
                  <Button
                    variant="primary"
                    size="md"
                    icon={<ArrowRight className="w-4 h-4" />}
                    onClick={() => navigate(resumeTarget)}
                  >
                    Continue Learning
                  </Button>
                </div>
              </CardContent>
            </Card>
          </section>
        );
      })()}

      {/* Programme Enrollment Statuses & Approval Tracking */}
      <section aria-labelledby="programmes-status-heading">
        <Card className={!progSummary.hasApprovedProgramme ? 'border-sky-200 bg-sky-50/40' : ''}>
          <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle id="programmes-status-heading" className="text-base flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-sky-600" />
                My Programme Enrollments &amp; Approval Status
              </CardTitle>
              <CardDescription className="text-xs">
                {progSummary.hasApprovedProgramme
                  ? `Approved in ${progSummary.approvedCount} programme(s) · ${progSummary.pendingCount} pending review`
                  : 'Select a certification programme and submit an enrollment request to unlock courses and learning materials.'}
              </CardDescription>
            </div>
            <Button variant="outline" size="xs" onClick={() => navigate('/student/programmes')}>
              Explore All Programmes
            </Button>
          </CardHeader>
          <CardContent>
            {programmeEnrollments.length === 0 ? (
              <EmptyState
                icon={<GraduationCap className="w-8 h-8 text-sky-600" />}
                title="No Programme Enrollment Requests Yet"
                description="You do not have an approved programme enrollment yet. Browse available programmes, inspect learning objectives and certifications, and submit an enrollment request for Administrator approval."
                actionLabel="Select a Programme"
                onAction={() => navigate('/student/programmes')}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {programmeEnrollments.map((pe) => {
                  const progTheme = getProgrammeTheme(pe.programmeId, pe.programme?.code || pe.programme?.title);
                  return (
                    <div
                      key={pe.id || pe.programmeId}
                      className={`p-4 rounded-xl bg-white border border-slate-200 ${progTheme.borderAccentClass} ${progTheme.hoverBorderClass} transition-colors flex flex-col justify-between gap-3`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Badge
                            variant={
                              pe.status === 'APPROVED'
                                ? 'success'
                                : pe.status === 'PENDING'
                                  ? 'warning'
                                  : pe.status === 'REJECTED'
                                    ? 'danger'
                                    : 'outline'
                            }
                            size="sm"
                          >
                            {pe.statusLabel || pe.status}
                          </Badge>
                          {pe.requestedAt && (
                            <span className="text-[11px] text-slate-400">
                              Requested {new Date(pe.requestedAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {pe.programme?.title || 'Certification Programme'}
                        </h3>
                        {pe.status === 'PENDING' && (
                          <p className="text-xs text-amber-800">
                            Awaiting Administrator review. Learning access will unlock upon approval.
                          </p>
                        )}
                        {pe.status === 'APPROVED' && (
                          <p className="text-xs text-emerald-700">
                            Approved — full access to programme courses and study materials enabled.
                          </p>
                        )}
                        {pe.status === 'REJECTED' && (
                          <p className="text-xs text-rose-700">
                            Rejected{pe.rejectionReason ? `: ${pe.rejectionReason}` : '.'}
                          </p>
                        )}
                      </div>
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="xs"
                          className="text-sky-700 hover:bg-sky-50 gap-1"
                          onClick={() => navigate(`/student/programmes/${pe.programmeId}`)}
                        >
                          {pe.status === 'APPROVED' ? 'Open Programme' : 'View Programme Status'}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* D. MY ENROLLED COURSES */}
      <section aria-labelledby="enrolled-courses-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 id="enrolled-courses-heading" className="text-lg font-bold text-slate-900 tracking-tight">
              My Enrolled Courses
            </h2>
            <p className="text-xs text-slate-500">
              Authorised courses within your approved certification programmes
            </p>
          </div>
          <Link
            to="/student/my-courses"
            className="text-xs font-semibold text-sky-600 hover:text-sky-700 whitespace-nowrap"
          >
            Manage All ({courses.length}) &rarr;
          </Link>
        </div>

        {courses.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-6 h-6 text-slate-400" />}
            title="No Course Enrollments Found"
            description="Once an Administrator approves your programme enrollment request, you can enroll in courses from the Course Catalogue."
            action={
              <Button
                size="sm"
                variant="primary"
                onClick={() =>
                  navigate(progSummary.hasApprovedProgramme ? '/student/courses' : '/student/programmes')
                }
              >
                {progSummary.hasApprovedProgramme ? 'Explore Course Catalogue' : 'Browse Programmes'}
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {courses.map((course) => {
              const progTheme = getProgrammeTheme(
                course.programmeId,
                course.programmeCode || course.programmeTitle
              );
              return (
                <Card
                  key={course.courseId}
                  hoverEffect
                  className={`flex flex-col justify-between overflow-hidden border-slate-200 ${progTheme.hoverBorderClass}`}
                >
                  <div className={`h-1.5 w-full ${progTheme.topBarClass}`} aria-hidden="true" />
                  <CardContent className="p-5 space-y-3">
                    <div
                      {...makeKeyboardClickableProps(
                        () => navigate(`/student/learn/${course.courseId}`),
                        `Open course ${course.courseTitle}`
                      )}
                      className="space-y-3 cursor-pointer rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border max-w-[220px] ${progTheme.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${progTheme.dotClass}`} aria-hidden="true" />
                          <span className="truncate">{course.programmeTitle}</span>
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {course.isArchived && (
                            <Badge variant="warning" size="sm">
                              Archived
                            </Badge>
                          )}
                          {course.isCompleted ? (
                            <Badge variant="success" size="sm">Completed</Badge>
                          ) : (
                            <Badge variant="info" size="sm">In Progress</Badge>
                          )}
                        </div>
                      </div>

                      <div>
                        <h3 className="font-bold text-slate-900 hover:text-sky-700 text-sm leading-snug">
                          {course.courseTitle}
                        </h3>
                        {course.description && (
                          <p className="text-xs text-slate-600 line-clamp-2 mt-1">{course.description}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Instructor: {course.instructorName}</span>
                        {course.modulesCount > 0 && <span>{course.modulesCount} Modules</span>}
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-slate-600">
                            {course.completedLessons} of {course.totalLessons} lessons completed
                          </span>
                          <span className="text-slate-900 font-bold tabular-nums">
                            {Math.round(course.completionPercentage)}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-2 rounded-full transition-all duration-300 ${
                              course.isCompleted ? 'bg-emerald-500' : progTheme.progressFillClass
                            }`}
                            style={{ width: `${Math.min(100, course.completionPercentage)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end gap-2">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => navigate(`/student/courses/${course.courseId}`)}
                      >
                        Course Details
                      </Button>
                      <Button
                        size="xs"
                        variant="primary"
                        icon={<ArrowRight className="w-3.5 h-3.5" />}
                        onClick={() => navigate(`/student/learn/${course.courseId}`)}
                      >
                        {course.isCompleted || course.isArchived ? 'Review Materials' : 'Open Course'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* E. UPCOMING ACTIVITIES & F. NOTIFICATIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="w-4 h-4 text-sky-600" />
              Upcoming Activities &amp; Deadlines
            </CardTitle>
            <CardDescription className="text-xs">
              Active assignments and available quizzes across your enrolled courses
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {upcomingAssignments.length === 0 && upcomingAssessments.length === 0 ? (
              <p className="text-slate-500 py-3">
                No pending assignments or open assessments right now.
              </p>
            ) : (
              <>
                {upcomingAssignments.slice(0, 3).map((ass: any) => {
                  const theme = getProgrammeTheme(ass.programmeId, ass.programmeTitle);
                  return (
                    <div
                      key={ass.id}
                      className={`p-3 rounded-xl border border-slate-200 ${theme.borderAccentClass} bg-white flex items-center justify-between gap-3`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <Badge variant="warning" size="sm">Assignment</Badge>
                          {ass.dueDate && (
                            <span className="text-[11px] text-slate-500">
                              Due {new Date(ass.dueDate).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-slate-900 truncate">{ass.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">{ass.courseTitle}</p>
                      </div>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => navigate(`/student/learn/${ass.courseId}`)}
                      >
                        Open
                      </Button>
                    </div>
                  );
                })}
                {upcomingAssessments.slice(0, 3).map((quiz: any) => {
                  const theme = getProgrammeTheme(quiz.programmeId, quiz.programmeTitle);
                  return (
                    <div
                      key={quiz.id}
                      className={`p-3 rounded-xl border border-slate-200 ${theme.borderAccentClass} bg-white flex items-center justify-between gap-3`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <Badge variant="info" size="sm">Quiz</Badge>
                          <span className="text-[11px] text-slate-500">
                            {quiz.timeLimitMinutes} mins · {quiz.attemptsUsed}/{quiz.maxAttempts} attempts
                          </span>
                        </div>
                        <p className="font-bold text-slate-900 truncate">{quiz.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">{quiz.courseTitle}</p>
                      </div>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => navigate(`/student/quizzes/${quiz.id}`)}
                      >
                        Open
                      </Button>
                    </div>
                  );
                })}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Bell className="w-4 h-4 text-rose-500" />
                Recent Notifications
                {typeof data?.unreadNotificationsCount === 'number' && data.unreadNotificationsCount > 0 && (
                  <Badge variant="danger" size="sm">
                    {data.unreadNotificationsCount} Unread
                  </Badge>
                )}
              </CardTitle>
              <CardDescription className="text-xs">
                Enrollment updates, grades, and trainer announcements
              </CardDescription>
            </div>
            <Button variant="ghost" size="xs" onClick={() => navigate('/student/notifications')}>
              View All
            </Button>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {recentNotifications.length === 0 ? (
              <p className="text-slate-500 py-3">
                You are all caught up — no recent notifications.
              </p>
            ) : (
              recentNotifications.slice(0, 5).map((notif: any) => (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() =>
                    navigate(
                      notif.actionUrl ||
                        (notif.courseId ? `/student/courses/${notif.courseId}` : '/student/notifications')
                    )
                  }
                  className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                    notif.isRead
                      ? 'border-slate-200 bg-white hover:bg-slate-50'
                      : 'border-sky-200 bg-sky-50/50 hover:bg-sky-50'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      {!notif.isRead && (
                        <span className="w-2 h-2 rounded-full bg-sky-600 shrink-0" aria-label="Unread" />
                      )}
                      <p className="font-bold text-slate-900 truncate">{notif.title}</p>
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-1">{notif.content}</p>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {new Date(notif.createdAt).toLocaleDateString()}
                  </span>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* G. LEARNING PROGRESS & VISUALIZATIONS */}
      <section aria-labelledby="progress-charts-heading" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-4">
            <CardTitle id="progress-charts-heading" className="text-base flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-sky-600" />
              Course Completion Progress
            </CardTitle>
            <CardDescription>Real-time syllabus completion across your enrolled courses</CardDescription>
          </CardHeader>
          <CardContent>
            <HorizontalBarChart
              defaultMax={100}
              emptyMessage="Enroll in a course to track lesson completion milestones."
              data={courses.map((c) => {
                const theme = getProgrammeTheme(c.programmeId, c.programmeCode || c.programmeTitle);
                return {
                  label: c.courseTitle,
                  value: Math.round(c.completionPercentage),
                  formattedValue: `${Math.round(c.completionPercentage)}%`,
                  hint: `${c.completedLessons}/${c.totalLessons} lessons`,
                  tone: c.isCompleted ? 'emerald' : theme.chartTone,
                };
              })}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Mastery Snapshot</CardTitle>
            <CardDescription>Verified completion &amp; assessment benchmarks</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-around gap-4 py-2">
            <RadialProgress
              percentage={summary.overallCompletionRate}
              label="Completion"
              sublabel={`${summary.completedCoursesCount} of ${summary.enrolledCoursesCount} courses`}
              tone="emerald"
              size={102}
            />
            <RadialProgress
              percentage={summary.averageQuizScorePercentage}
              label="Quiz Avg"
              sublabel={`${summary.quizzesAttemptedCount} attempts`}
              tone="indigo"
              size={102}
            />
          </CardContent>
        </Card>
      </section>

      {/* Personalized Learning Path, Recommendations & Knowledge Gaps (Phase 11) */}
      {personalization && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                Personalized Next Steps &amp; Recommendations
              </h2>
              <p className="text-xs text-slate-500">
                Transparent recommendations derived strictly from your progress, quiz results, trainer feedback, and verified prerequisites.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {personalization.summary.dismissedCount > 0 && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setIncludeDismissed((prev) => !prev)}
                >
                  {includeDismissed
                    ? 'Hide Dismissed'
                    : `Show Dismissed (${personalization.summary.dismissedCount})`}
                </Button>
              )}
              <Button
                type="button"
                size="xs"
                variant="outline"
                isLoading={loadingBrief}
                onClick={() => void handleGenerateBrief()}
                icon={<Sparkles className="w-3.5 h-3.5 text-purple-600" />}
              >
                Generate Study Brief
              </Button>
            </div>
          </div>

          {aiBrief && (
            <Alert
              variant="info"
              title={`Personalized Study Brief (${aiBrief.source === 'AI_ASSISTED' ? 'AI-Assisted + Verified Data' : 'Rules-Based Engine'})`}
              onClose={() => setAiBrief(null)}
            >
              <p className="whitespace-pre-line text-xs leading-relaxed">{aiBrief.narrative}</p>
            </Alert>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="border-sky-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Recommended Next Lessons</CardTitle>
                <CardDescription>
                  Immediate next milestones across your active enrollments
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {personalization.recommendedNextLessons.length === 0 ? (
                  <p className="text-slate-500 py-3">
                    No active next lessons queued. Explore eligible courses or set a learning goal.
                  </p>
                ) : (
                  personalization.recommendedNextLessons.slice(0, 4).map((item) => (
                    <div
                      key={item.key}
                      className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">{item.lessonTitle}</p>
                          <p className="text-[11px] text-slate-500">
                            {item.courseTitle} · {item.moduleTitle}
                          </p>
                        </div>
                        <Badge variant="info" size="sm">
                          {item.contentType}
                        </Badge>
                      </div>
                      <p className="text-slate-700 leading-relaxed">
                        <strong>Why:</strong> {item.why}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        {item.isDismissed ? (
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={() => void handleRestoreRecommendation(item.key)}
                          >
                            Restore
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            className="text-slate-500"
                            onClick={() => void handleDismissRecommendation(item.key, 'NEXT_LESSON')}
                          >
                            Dismiss
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="xs"
                          variant="primary"
                          onClick={() => navigate(item.actionUrl)}
                        >
                          Open Lesson
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="border-amber-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Knowledge Gaps &amp; Revision Priorities</CardTitle>
                <CardDescription>
                  Targeted review items based on assessments, trainer feedback, and competency gaps
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {personalization.knowledgeGaps.length === 0 &&
                personalization.revisionRecommendations.length === 0 ? (
                  <p className="text-slate-500 py-3">
                    No active knowledge gaps or low-score revision alerts detected.
                  </p>
                ) : (
                  <>
                    {personalization.knowledgeGaps.slice(0, 2).map((gap) => (
                      <div
                        key={gap.key}
                        className="p-3 rounded-lg border border-amber-200 bg-amber-50/50 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{gap.title}</span>
                          <Badge variant={gap.severity === 'HIGH' ? 'danger' : 'warning'} size="sm">
                            {gap.metricLabel}
                          </Badge>
                        </div>
                        <p className="text-slate-700">
                          <strong>Why:</strong> {gap.why}
                        </p>
                        <div className="flex items-center justify-between pt-1">
                          {gap.isDismissed ? (
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              onClick={() => void handleRestoreRecommendation(gap.key)}
                            >
                              Restore
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              onClick={() => void handleDismissRecommendation(gap.key, 'KNOWLEDGE_GAP')}
                            >
                              Dismiss
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => navigate(gap.actionUrl)}
                          >
                            Address Gap
                          </Button>
                        </div>
                      </div>
                    ))}
                    {personalization.revisionRecommendations.slice(0, 2).map((rev) => (
                      <div
                        key={rev.key}
                        className="p-3 rounded-lg border border-slate-200 bg-white space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{rev.title}</span>
                          <Badge variant="outline" size="sm">
                            {rev.sourceType.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                        <p className="text-slate-700">
                          <strong>Why:</strong> {rev.why}
                        </p>
                        <div className="flex items-center justify-between pt-1">
                          {rev.isDismissed ? (
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              onClick={() => void handleRestoreRecommendation(rev.key)}
                            >
                              Restore
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              onClick={() => void handleDismissRecommendation(rev.key, 'REVISION')}
                            >
                              Dismiss
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="xs"
                            variant="secondary"
                            onClick={() => navigate(rev.actionUrl)}
                          >
                            Revise Now
                          </Button>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {personalization.recommendedCourses.length > 0 && (
            <Card className="border-indigo-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Recommended Eligible Courses</CardTitle>
                <CardDescription>
                  Courses matching your learning priorities and verified prerequisites
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {personalization.recommendedCourses.slice(0, 4).map((rec) => {
                  const recTheme = getProgrammeTheme(undefined, rec.programmeTitle);
                  return (
                    <div
                      key={rec.key}
                      className={`p-3.5 rounded-lg border border-slate-200 bg-white space-y-2 ${recTheme.borderAccentClass}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{rec.title}</p>
                          <p className="text-[11px] text-slate-500">
                            {rec.programmeTitle || rec.category || 'Curriculum Track'} · {rec.difficultyLevel}
                          </p>
                        </div>
                        <Badge variant="outline" size="sm">
                          {rec.estimatedDurationMinutes}m
                        </Badge>
                      </div>
                      <p className="text-slate-700 leading-relaxed">
                        <strong>Why:</strong> {rec.why}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        {rec.isDismissed ? (
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={() => void handleRestoreRecommendation(rec.key)}
                          >
                            Restore
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            className="text-slate-500"
                            onClick={() => void handleDismissRecommendation(rec.key, 'COURSE')}
                          >
                            Dismiss
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => navigate(rec.actionUrl)}
                        >
                          View Course
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Saved Lesson Bookmarks & Recent Study Activity */}
      {(((data as any)?.bookmarks && (data as any).bookmarks.length > 0) ||
        ((data as any)?.studyHistory && (data as any).studyHistory.length > 0)) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {(data as any)?.bookmarks && (data as any).bookmarks.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Bookmark className="w-4 h-4 text-amber-500" />
                  Saved Lesson Bookmarks
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-slate-100">
                {(data as any).bookmarks.map((bm: any) => (
                  <div key={bm.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{bm.lesson?.title || 'Lesson'}</p>
                      <p className="text-[11px] text-slate-400 truncate">{bm.course?.title || 'Course'}</p>
                    </div>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => navigate(`/student/learn/${bm.courseId}/lessons/${bm.lessonId}`)}
                    >
                      Open
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {(data as any)?.studyHistory && (data as any).studyHistory.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <History className="w-4 h-4 text-sky-600" />
                  Recent Study History
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-slate-100">
                {(data as any).studyHistory.slice(0, 5).map((act: any) => (
                  <div key={act.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-700 font-medium truncate">{act.title}</span>
                    <span className="text-[10px] text-slate-400 font-mono shrink-0">
                      {new Date(act.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
