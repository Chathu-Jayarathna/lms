import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, tokenStorage } from '../../services/api';
import { extractApiList } from '../../utils/apiParsers';
import { Course, Programme, TrainerAnalyticsData } from '../../types/lms';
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
  LoadingSpinner,
  EmptyState,
  Alert,
  HorizontalBarChart,
  DonutChart,
  VerticalTrendChart,
} from '../../components/ui';
import {
  BookOpen,
  ChevronRight,
  Users,
  TrendingUp,
  ClipboardCheck,
  Award,
  Download,
  Activity,
} from 'lucide-react';

export const InstructorGradebookPage: React.FC = () => {
  const navigate = useNavigate();

  const [courses, setCourses] = useState<Course[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [analytics, setAnalytics] = useState<TrainerAnalyticsData | null>(null);
  const [courseFilter, setCourseFilter] = useState('');
  const [programmeFilter, setProgrammeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (courseFilter) params.set('courseId', courseFilter);
      if (programmeFilter) params.set('programmeId', programmeFilter);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const [cRes, pRes, aRes] = await Promise.all([
        api.get<any>('/api/v1/instructor/courses'),
        api.get<any>('/api/v1/programmes').catch(() => null),
        api.get<any>(`/api/v1/instructor/analytics?${params.toString()}`).catch(() => null),
      ]);
      const list: Course[] = extractApiList<Course>(cRes, ['items', 'courses']);
      setCourses(list);

      if (pRes) {
        setProgrammes(extractApiList<Programme>(pRes, ['items', 'programmes']));
      }

      const analyticsPayload = aRes?.data || aRes;
      if (analyticsPayload && analyticsPayload.overview) {
        setAnalytics(analyticsPayload as TrainerAnalyticsData);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch instructor gradebook and analytics.');
    } finally {
      setLoading(false);
    }
  }, [courseFilter, programmeFilter, startDate, endDate]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleExportCsv = async () => {
    const params = new URLSearchParams({ format: 'csv' });
    if (courseFilter) params.set('courseId', courseFilter);
    if (programmeFilter) params.set('programmeId', programmeFilter);
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);

    const token = tokenStorage.get();
    const res = await fetch(`/api/v1/instructor/analytics?${params.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'trainer_course_analytics.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading trainer analytics & gradebook..." className="py-24" />;
  }

  const ov = analytics?.overview;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Student Gradebook &amp; Trainer Analytics
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Real-time enrollment, participation, grading workload, assessment, and employability competency outcomes across your courses.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          icon={<Download className="w-4 h-4" />}
          onClick={handleExportCsv}
        >
          Export Analytics CSV
        </Button>
      </div>

      {error && (
        <Alert variant="danger" title="Error">
          {error}
        </Alert>
      )}

      {/* Analytics Filter Bar */}
      <Card className="border-slate-200">
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs items-end">
          <Select
            label="Course Filter"
            aria-label="Filter trainer analytics by course"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            options={[
              { value: '', label: 'All Assigned Courses' },
              ...courses.map((c) => ({ value: c.id, label: c.title })),
            ]}
          />
          <Select
            label="Programme Filter"
            aria-label="Filter trainer analytics by programme"
            value={programmeFilter}
            onChange={(e) => setProgrammeFilter(e.target.value)}
            options={[
              { value: '', label: 'All Programmes' },
              ...programmes.map((p) => ({ value: p.id, label: p.title })),
            ]}
          />
          <Input
            type="date"
            label="Start Date"
            aria-label="Trainer analytics start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            type="date"
            label="End Date"
            aria-label="Trainer analytics end date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setCourseFilter('');
              setProgrammeFilter('');
              setStartDate('');
              setEndDate('');
            }}
          >
            Reset Filters
          </Button>
        </CardContent>
      </Card>

      {/* Trainer Analytics KPI & Charts Section */}
      {ov && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <Card className="border-slate-200">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Enrollments</p>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{ov.totalEnrollments}</p>
                  <p className="text-[11px] text-slate-500">{ov.uniqueStudents} unique learners</p>
                </div>
                <Users className="w-6 h-6 text-sky-600" />
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Avg Progress</p>
                  <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">{ov.averageCourseCompletion}%</p>
                  <p className="text-[11px] text-slate-500">{ov.lessonsCompletedInRange} lessons completed</p>
                </div>
                <TrendingUp className="w-6 h-6 text-emerald-600" />
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Participation</p>
                  <p className="text-2xl font-extrabold text-indigo-700 mt-1 tabular-nums">{ov.participationEvents}</p>
                  <p className="text-[11px] text-slate-500">{ov.discussionPostsCount} discussions · {ov.attendancePresentCount}/{ov.attendanceTotalRecords} present</p>
                </div>
                <Activity className="w-6 h-6 text-indigo-600" />
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Assessment Avg</p>
                  <p className="text-2xl font-extrabold text-purple-700 mt-1 tabular-nums">{ov.averageQuizScore}%</p>
                  <p className="text-[11px] text-slate-500">Pass rate {ov.quizPassRate}% · Assign {ov.averageAssignmentScore}%</p>
                </div>
                <Award className="w-6 h-6 text-purple-600" />
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Grading Workload</p>
                  <p className="text-2xl font-extrabold text-rose-700 mt-1 tabular-nums">{ov.totalPendingGradingWorkload}</p>
                  <p className="text-[11px] text-slate-500">{ov.pendingQuizGradingCount} quizzes · {ov.pendingAssignmentGradingCount} assignments</p>
                </div>
                <ClipboardCheck className="w-6 h-6 text-rose-600" />
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Enrollment &amp; Completion Trends</CardTitle>
                <CardDescription>Real learner enrollments vs completions across selected courses</CardDescription>
              </CardHeader>
              <CardContent>
                <VerticalTrendChart
                  primaryLabel="Enrollments"
                  secondaryLabel="Completions"
                  emptyMessage="No enrollments or completions recorded in this period."
                  data={(analytics?.enrollmentTrend || []).map((t) => ({
                    label: t.bucket,
                    primary: t.enrollments,
                    secondary: t.completions,
                  }))}
                />
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Competency Outcomes</CardTitle>
                <CardDescription>Verified attainment across enrolled learners</CardDescription>
              </CardHeader>
              <CardContent>
                <DonutChart
                  ariaLabel="Trainer competency outcomes"
                  centerValue={
                    ov.competencyDemonstratedCount + ov.competencyDevelopingCount + ov.competencyNotYetCount
                  }
                  centerLabel="Profiles"
                  segments={[
                    { label: 'Demonstrated', value: ov.competencyDemonstratedCount, tone: 'emerald' },
                    { label: 'Developing', value: ov.competencyDevelopingCount, tone: 'amber' },
                    { label: 'Not Yet', value: ov.competencyNotYetCount, tone: 'slate' },
                  ]}
                />
              </CardContent>
            </Card>
          </div>

          {(analytics?.courseBreakdown || []).length > 0 && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Course-by-Course Grading &amp; Participation Matrix</CardTitle>
                <CardDescription>Submission load, completion rates, and certificates per course</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <HorizontalBarChart
                  defaultMax={100}
                  data={analytics!.courseBreakdown.map((c) => ({
                    label: c.title,
                    value: c.averageCompletionPercentage,
                    formattedValue: `${c.averageCompletionPercentage}%`,
                    hint: `${c.totalEnrollments} enrolled · ${c.pendingGradingCount} pending · ${c.certificatesIssued} certs`,
                    tone: c.averageCompletionPercentage >= 70 ? 'emerald' : 'sky',
                  }))}
                />
              </CardContent>
            </Card>
          )}
        </>
      )}

      {courses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-10 h-10 text-slate-400" />}
          title="No Assigned Courses"
          description="You do not have any courses assigned to your instructor profile."
          actionLabel="Create Course"
          onAction={() => navigate('/instructor/courses/new')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((course) => {
            const enrollmentsCount = course._count?.enrollments ?? 0;
            const modulesCount = course._count?.modules ?? course.modules?.length ?? 0;

            return (
              <Card key={course.id} className="flex flex-col justify-between hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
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
                      {enrollmentsCount} Students
                    </span>
                  </div>

                  <CardTitle className="text-base font-bold text-slate-900 line-clamp-1 mt-2">
                    {course.title}
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500 line-clamp-2">
                    {course.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3 pb-4">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">Curriculum Structure</span>
                    <span className="font-bold text-slate-800">{modulesCount} Modules</span>
                  </div>
                </CardContent>

                <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => navigate(`/instructor/courses/${course.id}/students`)}
                    className="text-slate-600 hover:text-slate-900"
                  >
                    Roster
                  </Button>

                  <Button
                    variant="primary"
                    size="xs"
                    onClick={() => navigate(`/instructor/courses/${course.id}/progress`)}
                    className="gap-1 font-semibold"
                  >
                    Inspect Progress
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
