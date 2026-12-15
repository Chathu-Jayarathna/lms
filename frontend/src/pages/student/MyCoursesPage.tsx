import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { Course } from '../../types/lms';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import {
  formatApiErrorDiagnostic,
  makeKeyboardClickableProps,
} from '../../utils/apiParsers';
import { getProgrammeTheme } from '../../utils/programmeTheme';
import {
  GraduationCap,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Clock,
  Layers,
  Sparkles,
  Award,
  PlayCircle,
} from 'lucide-react';

interface EnrolledCourseItem {
  courseId?: string;
  id?: string;
  enrollmentId?: string;
  title?: string;
  courseTitle?: string;
  description?: string;
  instructorName?: string;
  programmeId?: string | null;
  programmeTitle?: string | null;
  programmeCode?: string | null;
  examCode?: string | null;
  certificationTitle?: string | null;
  modulesCount?: number;
  totalLessons?: number;
  totalLessonsCount?: number;
  completedLessons?: number;
  completedLessonsCount?: number;
  completionPercentage?: number;
  progressPercentage?: number;
  isCompleted?: boolean;
  status?: string;
  lastLessonId?: string | null;
  lastLessonTitle?: string | null;
  course?: Course & { examCode?: string | null; certificationTitle?: string | null };
}

export const MyCoursesPage: React.FC = () => {
  const navigate = useNavigate();

  const [courses, setCourses] = useState<EnrolledCourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ALL' | 'IN_PROGRESS' | 'COMPLETED'>('ALL');
  const [selectedProgrammeId, setSelectedProgrammeId] = useState<string>('ALL');
  const [withdrawTarget, setWithdrawTarget] = useState<{ courseId: string; title: string } | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const fetchMyCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<any>('/api/v1/student/courses');
      const list = Array.isArray(res)
        ? res
        : res?.enrollments || res?.courses || res?.data || res?.items || [];
      setCourses(list);
    } catch (err: unknown) {
      const diag = formatApiErrorDiagnostic(err, 'Could not fetch enrolled courses.');
      setError(diag.diagnostic ? `${diag.message} (${diag.diagnostic})` : diag.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMyCourses();
  }, [fetchMyCourses]);

  const handleConfirmWithdraw = async () => {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    setError(null);
    try {
      await api.post(`/api/v1/courses/${withdrawTarget.courseId}/drop`, {
        reason: 'Learner withdrew from My Courses portal',
      });
      setSuccessMsg(`Successfully withdrew from "${withdrawTarget.title}".`);
      setWithdrawTarget(null);
      await fetchMyCourses();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not withdraw from this course.');
      setWithdrawTarget(null);
    } finally {
      setWithdrawing(false);
    }
  };

  const normalizedCourses = courses.map((item) => {
    const cId = item.courseId || item.id || item.course?.id || item.enrollmentId || '';
    const title = item.courseTitle || item.title || item.course?.title || 'Course';
    const description = item.description || item.course?.description || '';
    const instructor = item.instructorName || item.course?.instructor?.name || 'TGL Instructor';
    const programmeId =
      item.programmeId ?? item.course?.programmeId ?? item.course?.programme?.id ?? null;
    const programmeTitle =
      item.programmeTitle || item.course?.programme?.title || 'Certification Programme';
    const programmeCode = item.programmeCode || item.course?.programme?.code || null;
    const examCode = item.examCode || item.course?.examCode || null;
    const certificationTitle = item.certificationTitle || item.course?.certificationTitle || null;
    const modulesCount =
      item.modulesCount ?? (Array.isArray(item.course?.modules) ? item.course!.modules.length : 0);
    const total = item.totalLessons ?? item.totalLessonsCount ?? item.course?.totalLessons ?? 0;
    const completed =
      item.completedLessons ?? item.completedLessonsCount ?? item.course?.completedLessons ?? 0;
    const percentage =
      item.progressPercentage ??
      item.completionPercentage ??
      item.course?.completionPercentage ??
      (total > 0 ? Math.round((completed / total) * 100) : 0);
    const isCompleted = item.isCompleted ?? percentage >= 100;
    const isArchived = Boolean(
      item.course?.isArchived ?? (item.course as any)?.publicationStatus === 'ARCHIVED'
    );
    const lastLessonId = item.lastLessonId ?? null;
    const lastLessonTitle = item.lastLessonTitle ?? null;

    return {
      courseId: cId,
      title,
      description,
      instructor,
      programmeId,
      programmeTitle,
      programmeCode,
      examCode,
      certificationTitle,
      modulesCount,
      totalLessons: total,
      completedLessons: completed,
      completionPercentage: percentage,
      isCompleted,
      isArchived,
      lastLessonId,
      lastLessonTitle,
      theme: getProgrammeTheme(programmeId, programmeCode || programmeTitle),
    };
  });

  // Distinct approved programmes present across student's enrolled courses
  const programmeGroups = Array.from(
    new Map(
      normalizedCourses.map((c) => [
        c.programmeId || c.programmeTitle,
        {
          key: c.programmeId || c.programmeTitle,
          title: c.programmeTitle,
          theme: c.theme,
          count: normalizedCourses.filter(
            (other) => (other.programmeId || other.programmeTitle) === (c.programmeId || c.programmeTitle)
          ).length,
        },
      ])
    ).values()
  );

  const filteredCourses = normalizedCourses.filter((c) => {
    if (activeTab === 'IN_PROGRESS' && c.isCompleted) return false;
    if (activeTab === 'COMPLETED' && !c.isCompleted) return false;
    if (selectedProgrammeId !== 'ALL') {
      const pKey = c.programmeId || c.programmeTitle;
      if (pKey !== selectedProgrammeId) return false;
    }
    return true;
  });

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading your enrolled courses..." className="py-20" />;
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <Badge variant="info" size="sm">
                Approved Programme Learning
              </Badge>
              <span className="text-xs text-slate-500 font-medium">
                {normalizedCourses.length} Enrolled {normalizedCourses.length === 1 ? 'Course' : 'Courses'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              My Enrolled Courses
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
              Study courses within your Administrator-approved certification programmes, track module completion, and resume from your latest lesson.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<Layers className="w-4 h-4 text-sky-600" />}
              onClick={() => navigate('/student/programmes')}
            >
              My Programmes
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<BookOpen className="w-4 h-4 text-sky-600" />}
              onClick={() => navigate('/student/courses')}
            >
              Browse Catalogue
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Sparkles className="w-4 h-4" />}
              onClick={() => navigate('/student/ai')}
            >
              Ask AI Tutor
            </Button>
          </div>
        </div>

        {/* Status Tabs + Consistent Programme Colour Filter Pills */}
        <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'ALL'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Courses ({normalizedCourses.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('IN_PROGRESS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'IN_PROGRESS'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              In Progress ({normalizedCourses.filter((c) => !c.isCompleted).length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('COMPLETED')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'COMPLETED'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Completed ({normalizedCourses.filter((c) => c.isCompleted).length})
            </button>
          </div>

          {programmeGroups.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mr-1">
                Programme Theme:
              </span>
              <button
                type="button"
                onClick={() => setSelectedProgrammeId('ALL')}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                  selectedProgrammeId === 'ALL'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                All Programmes
              </button>
              {programmeGroups.map((pg) => {
                const isSelected = selectedProgrammeId === pg.key;
                return (
                  <button
                    key={pg.key}
                    type="button"
                    onClick={() => setSelectedProgrammeId(pg.key)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                      isSelected
                        ? `${pg.theme.solidBadgeClass} border-transparent shadow-xs`
                        : `${pg.theme.badgeClass} hover:opacity-90`
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${isSelected ? 'bg-white' : pg.theme.dotClass}`}
                      aria-hidden="true"
                    />
                    <span className="truncate max-w-[200px]">{pg.title}</span>
                    <span className="opacity-75">({pg.count})</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            <Button variant="outline" size="xs" onClick={fetchMyCourses}>
              Retry
            </Button>
          </div>
        </Alert>
      )}

      {successMsg && (
        <Alert variant="success" onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}

      {/* Courses List Grid */}
      {filteredCourses.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="w-8 h-8 text-slate-400" />}
          title={
            activeTab === 'COMPLETED'
              ? 'No completed courses yet'
              : activeTab === 'IN_PROGRESS'
              ? 'No courses currently in progress'
              : 'You have not enrolled in any courses yet'
          }
          description={
            normalizedCourses.length === 0
              ? 'Explore approved certification programmes and enroll in courses to build your employability credentials.'
              : 'Try adjusting the status or programme filter above to view your other course enrollments.'
          }
          actionLabel="Explore Course Catalogue"
          onAction={() => navigate('/student/courses')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => {
            const continueUrl = course.lastLessonId
              ? `/student/learn/${course.courseId}/lessons/${course.lastLessonId}`
              : `/student/learn/${course.courseId}`;

            return (
              <Card
                key={course.courseId}
                className={`flex flex-col justify-between overflow-hidden hover:shadow-md transition-all duration-200 border-slate-200 ${course.theme.hoverBorderClass}`}
              >
                {/* Top Programme Color Strip */}
                <div className={`h-1.5 w-full ${course.theme.topBarClass}`} aria-hidden="true" />

                <div
                  {...makeKeyboardClickableProps(
                    () => navigate(continueUrl),
                    `Open learning hub for ${course.title}`
                  )}
                  className="cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500 flex-1 flex flex-col"
                >
                  {/* Visual Banner Header */}
                  <div className={`px-5 pt-4 pb-3 border-b border-slate-100 ${course.theme.softBgClass}`}>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border max-w-[205px] ${course.theme.badgeClass}`}
                        title={course.programmeTitle}
                      >
                        <span className={`w-2 h-2 rounded-full shrink-0 ${course.theme.dotClass}`} aria-hidden="true" />
                        <span className="truncate">{course.programmeTitle}</span>
                      </span>

                      <div className="flex items-center gap-1 shrink-0">
                        {course.isArchived && (
                          <Badge variant="warning" size="sm">
                            Archived
                          </Badge>
                        )}
                        {course.isCompleted ? (
                          <Badge variant="success" size="sm" className="flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Completed
                          </Badge>
                        ) : (
                          <Badge variant="info" size="sm" className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            In Progress
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <CardHeader className="space-y-2 pb-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${course.theme.iconContainerClass}`}
                        aria-hidden="true"
                      >
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        {(course.examCode || course.certificationTitle) && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                            {course.examCode && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px]">
                                {course.examCode}
                              </span>
                            )}
                            {course.certificationTitle && (
                              <span className="inline-flex items-center gap-1 truncate text-slate-600">
                                <Award className="w-3 h-3 text-amber-600 shrink-0" />
                                <span className="truncate">{course.certificationTitle}</span>
                              </span>
                            )}
                          </div>
                        )}
                        <CardTitle className="text-base font-bold text-slate-900 hover:text-sky-700 line-clamp-2 leading-snug">
                          {course.title}
                        </CardTitle>
                      </div>
                    </div>

                    <CardDescription className="line-clamp-2 text-xs text-slate-600 leading-relaxed pt-1">
                      {course.description || 'Structured certification preparation and employability training course.'}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0 mt-auto">
                    {course.lastLessonTitle && (
                      <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px] text-slate-700 flex items-center gap-2">
                        <PlayCircle className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        <span className="truncate">
                          Last studied: <strong>{course.lastLessonTitle}</strong>
                        </span>
                      </div>
                    )}

                    {/* Progress Bar */}
                    <div>
                      <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                        <span className="text-slate-600">
                          Syllabus Progress ({course.completedLessons}/{course.totalLessons} lessons)
                        </span>
                        <span className="text-slate-900 font-bold tabular-nums">
                          {course.completionPercentage}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-2 rounded-full transition-all duration-300 ${
                            course.isCompleted ? 'bg-emerald-500' : course.theme.progressFillClass
                          }`}
                          style={{
                            width: `${Math.min(100, Math.max(0, course.completionPercentage))}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                      <span className="inline-flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-slate-400" />
                        {course.modulesCount > 0 ? `${course.modulesCount} Modules` : `${course.totalLessons} Units`}
                      </span>
                      <span className="truncate max-w-[140px] font-medium text-slate-700">
                        {course.instructor}
                      </span>
                    </div>
                  </CardContent>
                </div>

                <CardFooter className="pt-3 bg-slate-50/60 border-t border-slate-100 flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1 min-w-[130px]"
                    icon={<ArrowRight className="w-3.5 h-3.5" />}
                    onClick={() => navigate(continueUrl)}
                  >
                    {course.isCompleted ? 'Review Materials' : 'Continue Learning'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/student/courses/${course.courseId}`)}
                    aria-label={`View course details for ${course.title}`}
                  >
                    Details
                  </Button>
                  {!course.isCompleted && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setWithdrawTarget({ courseId: course.courseId, title: course.title })}
                      className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                      aria-label={`Withdraw from ${course.title}`}
                    >
                      Withdraw
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {withdrawTarget && (
        <Modal
          isOpen={true}
          onClose={() => !withdrawing && setWithdrawTarget(null)}
          title="Confirm Course Withdrawal"
          description={`Are you sure you want to withdraw from "${withdrawTarget.title}"? Your progress records remain saved if you decide to re-enroll later.`}
          footer={
            <div className="flex justify-end gap-2 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setWithdrawTarget(null)}
                disabled={withdrawing}
              >
                Keep Enrollment
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={withdrawing}
                onClick={handleConfirmWithdraw}
              >
                Confirm Withdrawal
              </Button>
            </div>
          }
        >
          <p className="text-xs text-slate-600 py-2">
            Withdrawing removes access to course materials and quizzes until you re-enroll from the Course Catalogue.
          </p>
        </Modal>
      )}
    </div>
  );
};
