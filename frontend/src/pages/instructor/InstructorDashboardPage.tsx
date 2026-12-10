import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { InstructorDashboardData } from '../../types/lms';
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
  DonutChart,
} from '../../components/ui';
import { makeKeyboardClickableProps } from '../../utils/apiParsers';
import {
  BookOpen,
  Users,
  Award,
  TrendingUp,
  AlertTriangle,
  PlusCircle,
  FileCheck2,
  ChevronRight,
  Sparkles,
  ClipboardCheck,
} from 'lucide-react';

export const InstructorDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<InstructorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<any>('/api/v1/instructor/dashboard');
      // Support both direct object and res.data wrapping
      const dashData: InstructorDashboardData = res?.data || res;
      setData(dashData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch instructor dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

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
        title="Could Not Load Instructor Dashboard"
        message={error}
        onRetry={fetchDashboard}
      />
    );
  }

  const overview = data?.overview || {
    assignedCoursesCount: 0,
    totalEnrollmentsCount: 0,
    uniqueStudentsCount: 0,
    activeEnrollmentsCount: 0,
    completedEnrollmentsCount: 0,
    averageCourseCompletion: 0,
    totalQuizzesCount: 0,
    totalEvaluatedSubmissions: 0,
    classAverageQuizScore: 0,
    pendingGradingCount: 0,
  };

  const courses = data?.courses || [];
  const learnersNeedingSupport = data?.learnersNeedingSupport || [];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-amber-700 via-amber-800 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="max-w-3xl relative z-10">
          <div className="flex items-center gap-2 mb-3">
            <Badge variant="warning" size="sm" className="bg-amber-600/60 text-amber-100 border-amber-500/40">
              Instructor / Trainer Workspace
            </Badge>
            <span className="text-xs text-amber-200/80 font-mono">Academic Portfolio</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
            Welcome back, {user?.name}!
          </h1>
          <p className="text-amber-100 text-xs sm:text-sm leading-relaxed mb-6 max-w-2xl">
            Author and publish vocational curricula, monitor real-time learner milestone completions, review automated assessment grades, and provide targeted academic interventions.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/instructor/courses/new')}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold border-none shadow-sm gap-2"
            >
              <PlusCircle className="w-4 h-4" />
              Create New Course
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/instructor/courses')}
              className="bg-transparent border-white/40 text-white hover:bg-white/15 gap-2"
            >
              <BookOpen className="w-4 h-4" />
              Manage Courses
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/instructor/progress')}
              className="bg-transparent border-white/40 text-white hover:bg-white/15 gap-2"
            >
              <Users className="w-4 h-4" />
              Student Gradebook
            </Button>
          </div>
        </div>

        <div className="absolute right-0 bottom-0 translate-x-10 translate-y-10 opacity-10 pointer-events-none">
          <Award className="w-80 h-80 text-white" />
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Dashboard Data Issue">
          {error}
        </Alert>
      )}

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Assigned Courses</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{overview.assignedCoursesCount}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Authoring & Teaching</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Active Learners</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{overview.uniqueStudentsCount}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">{overview.totalEnrollmentsCount} total enrollments</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-sky-100 flex items-center justify-center text-sky-700 shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Syllabus Progress</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{overview.averageCourseCompletion}%</h3>
              <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">{overview.completedEnrollmentsCount} completed</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Assessment Avg</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{overview.classAverageQuizScore}%</h3>
              <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">{overview.totalEvaluatedSubmissions} evaluated</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-purple-100 flex items-center justify-center text-purple-700 shrink-0">
              <Award className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Pending Grading</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{overview.pendingGradingCount || 0}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Awaiting review</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-rose-100 flex items-center justify-center text-rose-700 shrink-0">
              <ClipboardCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Real-Data Cohort Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Course Completion Rates Across Portfolio</CardTitle>
            <CardDescription>Average syllabus progress and learner count per assigned course</CardDescription>
          </CardHeader>
          <CardContent>
            <HorizontalBarChart
              defaultMax={100}
              emptyMessage="Assign or publish a course to view student completion metrics."
              data={courses.map((c) => ({
                label: c.title,
                value: Math.round(c.averageCompletionPercentage),
                formattedValue: `${Math.round(c.averageCompletionPercentage)}%`,
                hint: `${c.totalStudents} ${c.totalStudents === 1 ? 'learner' : 'learners'}`,
                tone: c.averageCompletionPercentage >= 70 ? 'emerald' : 'amber',
              }))}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Enrollment & Grading Breakdown</CardTitle>
            <CardDescription>Active vs completed cohorts & pending reviews</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutChart
              ariaLabel="Enrollment status distribution"
              centerValue={overview.totalEnrollmentsCount}
              centerLabel="Enrollments"
              segments={[
                {
                  label: 'Active Learners',
                  value: overview.activeEnrollmentsCount,
                  tone: 'sky',
                },
                {
                  label: 'Completed Course',
                  value: overview.completedEnrollmentsCount,
                  tone: 'emerald',
                },
                {
                  label: 'Pending Grading',
                  value: (overview.pendingGradingCount || 0) + (overview.pendingAssignmentReviewsCount || 0),
                  tone: 'rose',
                },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      {/* Learners Needing Support Alert Section */}
      {learnersNeedingSupport.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/40">
          <CardHeader className="pb-3 border-b border-amber-200/60">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle className="text-base font-bold text-amber-900">
                    Learners Requiring Academic Attention ({learnersNeedingSupport.length})
                  </CardTitle>
                  <CardDescription className="text-xs text-amber-700">
                    Learners identified with stalled progress or assessment difficulty based on transparent academic criteria.
                  </CardDescription>
                </div>
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => navigate('/instructor/progress')}
                className="bg-white border-amber-300 text-amber-800 hover:bg-amber-100"
              >
                View Full Gradebook
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            <div className="divide-y divide-amber-200/50">
              {learnersNeedingSupport.slice(0, 5).map((learner, idx) => (
                <div
                  key={`${learner.studentId}-${learner.courseId}-${idx}`}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-amber-100/30 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">{learner.studentName}</span>
                      <span className="text-xs text-slate-500 font-mono">({learner.studentEmail})</span>
                      <Badge variant="warning" size="sm" className="text-[10px]">
                        {learner.progressPercentage}% Completed
                      </Badge>
                    </div>
                    <p className="text-xs text-amber-900 font-medium flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600 inline-block" />
                      {learner.reason}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Course: <span className="font-medium text-slate-700">{learner.courseTitle}</span>
                    </p>
                  </div>

                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => navigate(`/instructor/courses/${learner.courseId}/progress`)}
                    className="self-start sm:self-auto bg-white border-amber-300 text-amber-800 hover:bg-amber-100 gap-1"
                  >
                    Inspect Progress
                    <ChevronRight className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Assigned Courses Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Assigned Courses & Teaching Portfolio</h2>
            <p className="text-xs text-slate-500">Overview of your courses, active rosters, and syllabus progress</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/instructor/courses')}
            className="gap-1.5"
          >
            View All Courses
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {courses.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-10 h-10 text-slate-400" />}
            title="No Assigned Courses Found"
            description="You do not currently have any vocational training courses assigned to your instructor profile."
            actionLabel="Create First Course"
            onAction={() => navigate('/instructor/courses/new')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {courses.map((course) => (
              <Card key={course.courseId} className="flex flex-col justify-between hover:shadow-md transition-shadow">
                <CardHeader
                  {...makeKeyboardClickableProps(
                    () => navigate(`/instructor/courses/${course.courseId}/curriculum`),
                    `Manage curriculum for ${course.title}`
                  )}
                  className="pb-3 cursor-pointer rounded-t-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Badge
                      variant={
                        course.publicationStatus === 'PUBLISHED'
                          ? 'success'
                          : course.publicationStatus === 'DRAFT'
                          ? 'warning'
                          : 'outline'
                      }
                      size="sm"
                    >
                      {course.publicationStatus}
                    </Badge>
                    <span className="text-xs font-semibold text-slate-500">
                      {course.totalLessons} Lessons
                    </span>
                  </div>
                  <CardTitle className="text-base font-bold text-slate-900 hover:text-sky-700 line-clamp-1 mt-2">
                    {course.title}
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-3 pb-4">
                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div>
                      <span className="text-slate-400 text-[10px] uppercase font-bold block">Learners</span>
                      <span className="font-bold text-slate-800 text-sm">{course.totalStudents}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] uppercase font-bold block">Avg Progress</span>
                      <span className="font-bold text-emerald-700 text-sm">{course.averageCompletionPercentage}%</span>
                    </div>
                  </div>

                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-emerald-600 h-1.5 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, course.averageCompletionPercentage)}%` }}
                    />
                  </div>
                </CardContent>

                <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => navigate(`/instructor/courses/${course.courseId}/curriculum`)}
                    className="text-sky-700 hover:text-sky-800 hover:bg-sky-50"
                  >
                    <span>Curriculum</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => navigate(`/instructor/courses/${course.courseId}/students`)}
                      title="View Enrolled Learners"
                    >
                      Roster
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => navigate(`/instructor/courses/${course.courseId}/quizzes`)}
                      title="Manage Quizzes"
                    >
                      Quizzes
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Recent Academic Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Enrollments */}
        <Card>
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-600" />
              Recent Course Enrollments
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Latest learners joining your assigned courses
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {(!data?.recentActivity?.recentEnrollments || data.recentActivity.recentEnrollments.length === 0) ? (
              <p className="p-5 text-xs text-slate-400 italic text-center">No recent student enrollments recorded.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {data.recentActivity.recentEnrollments.map((enr) => (
                  <div key={enr.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50/60 transition-colors">
                    <div>
                      <p className="font-semibold text-slate-900">{enr.studentName}</p>
                      <p className="text-[11px] text-slate-500">{enr.courseTitle}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant="info" size="sm">
                        {enr.status}
                      </Badge>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {new Date(enr.enrolledAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Submissions */}
        <Card>
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-purple-600" />
              Recent Assessment Submissions
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Latest quiz attempts submitted across your courses
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {(!data?.recentActivity?.recentSubmissions || data.recentActivity.recentSubmissions.length === 0) ? (
              <p className="p-5 text-xs text-slate-400 italic text-center">No recent assessment submissions recorded.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {data.recentActivity.recentSubmissions.map((sub) => (
                  <div key={sub.attemptId} className="p-3.5 flex items-center justify-between hover:bg-slate-50/60 transition-colors">
                    <div>
                      <p className="font-semibold text-slate-900">{sub.studentName}</p>
                      <p className="text-[11px] text-slate-500">{sub.quizTitle} • {sub.courseTitle}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant={sub.status === 'SUBMITTED' ? 'warning' : sub.percentage >= 70 ? 'success' : 'danger'} size="sm">
                        {sub.status === 'SUBMITTED' ? 'Pending Review' : `${sub.percentage}%`}
                      </Badge>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {new Date(sub.submittedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Access Tools Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="hover:border-sky-300 hover:bg-sky-50/20 transition-all cursor-pointer" onClick={() => navigate('/instructor/courses/new')}>
          <CardContent className="p-5 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <PlusCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">Curriculum Authoring</h3>
              <p className="text-xs text-slate-500 mt-1">
                Create new vocational courses, configure programme modules, and attach multimedia learning resources.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:border-purple-300 hover:bg-purple-50/20 transition-all cursor-pointer" onClick={() => navigate('/instructor/assessments')}>
          <CardContent className="p-5 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">AI Assessment Generator</h3>
              <p className="text-xs text-slate-500 mt-1">
                Generate practice questions with academic AI, review pedagogical rationales, and import into course assessments.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:border-emerald-300 hover:bg-emerald-50/20 transition-all cursor-pointer" onClick={() => navigate('/instructor/progress')}>
          <CardContent className="p-5 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">Employability Gradebook</h3>
              <p className="text-xs text-slate-500 mt-1">
                Inspect per-student quiz scores, milestone completions, and identify learners falling behind graduation targets.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
