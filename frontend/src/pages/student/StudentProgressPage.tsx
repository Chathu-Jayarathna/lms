import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, tokenStorage } from '../../services/api';
import {
  StudentProgressSummary,
  LessonBookmarkItem,
  LearningActivityItem,
  AssignmentItem,
  StudentCompetencyDashboard,
  CompetencyStatus,
  LearningGoalItem,
  LearningGoalType,
  CertificateItem,
  CertificateEligibilitySummary,
  StudentAnalyticsData,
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
  Modal,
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
  ErrorState,
  HorizontalBarChart,
  RadialProgress,
  VerticalTrendChart,
} from '../../components/ui';
import {
  BarChart3,
  CheckCircle2,
  BookOpen,
  Award,
  TrendingUp,
  ArrowRight,
  ShieldCheck,
  Target,
  Search,
  Bookmark,
  Clock,
  Play,
  Download,
  ExternalLink,
} from 'lucide-react';

type SortField = 'courseTitle' | 'completionPercentage' | 'quizzesAttempted';

export const StudentProgressPage: React.FC = () => {
  const navigate = useNavigate();

  const [progress, setProgress] = useState<StudentProgressSummary | null>(null);
  const [bookmarks, setBookmarks] = useState<LessonBookmarkItem[]>([]);
  const [activities, setActivities] = useState<LearningActivityItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [competencyData, setCompetencyData] = useState<StudentCompetencyDashboard | null>(null);
  const [evidenceModalOpen, setEvidenceModalOpen] = useState(false);
  const [evidenceCompId, setEvidenceCompId] = useState('');
  const [evidenceTitle, setEvidenceTitle] = useState('');
  const [evidenceCourseId, setEvidenceCourseId] = useState('');
  const [evidenceArtifactUrl, setEvidenceArtifactUrl] = useState('');
  const [evidenceReflection, setEvidenceReflection] = useState('');
  const [submittingEvidence, setSubmittingEvidence] = useState(false);
  const [evidenceFeedbackMsg, setEvidenceFeedbackMsg] = useState<string | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const [goals, setGoals] = useState<LearningGoalItem[]>([]);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalType, setGoalType] = useState<LearningGoalType>('COURSE_COMPLETION');
  const [goalCourseId, setGoalCourseId] = useState('');
  const [goalCompId, setGoalCompId] = useState('');
  const [goalTargetValue, setGoalTargetValue] = useState('100');
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalMessage, setGoalMessage] = useState<string | null>(null);
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [courseEligibilities, setCourseEligibilities] = useState<CertificateEligibilitySummary[]>([]);
  const [programmeEligibilities, setProgrammeEligibilities] = useState<CertificateEligibilitySummary[]>([]);
  const [claimingTargetId, setClaimingTargetId] = useState<string | null>(null);
  const [downloadingCertId, setDownloadingCertId] = useState<string | null>(null);
  const [certFeedbackMsg, setCertFeedbackMsg] = useState<string | null>(null);
  const [certErrorMsg, setCertErrorMsg] = useState<string | null>(null);
  const [studentAnalytics, setStudentAnalytics] = useState<StudentAnalyticsData | null>(null);
  const [analyticsCourseId, setAnalyticsCourseId] = useState<string>('');
  const [analyticsStartDate, setAnalyticsStartDate] = useState<string>('');
  const [analyticsEndDate, setAnalyticsEndDate] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'IN_PROGRESS' | 'COMPLETED'>('ALL');
  const [sortField, setSortField] = useState<SortField>('completionPercentage');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const fetchProgress = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<any>('/api/v1/student/progress');
      const summaryData: StudentProgressSummary = res?.data || res;
      setProgress(summaryData);

      try {
        const analyticsParams = new URLSearchParams();
        if (analyticsCourseId) analyticsParams.set('courseId', analyticsCourseId);
        if (analyticsStartDate) analyticsParams.set('startDate', analyticsStartDate);
        if (analyticsEndDate) analyticsParams.set('endDate', analyticsEndDate);

        const [bmRes, actRes, assRes, compRes, goalRes, certRes, stAnalyticsRes] = await Promise.all([
          api.get<any>('/api/v1/student/bookmarks'),
          api.get<any>('/api/v1/student/activity?limit=10'),
          api.get<any>('/api/v1/student/assignments'),
          api.get<any>('/api/v1/student/competencies').catch(() => null),
          api.get<any>('/api/v1/student/goals').catch(() => null),
          api.get<any>('/api/v1/certificates/my').catch(() => null),
          api.get<any>(`/api/v1/student/analytics?${analyticsParams.toString()}`).catch(() => null),
        ]);
        const bmList = bmRes?.bookmarks || bmRes?.data?.bookmarks || [];
        const actList = actRes?.activities || actRes?.data?.activities || [];
        const assList = assRes?.assignments || assRes?.data?.assignments || [];
        if (Array.isArray(bmList)) setBookmarks(bmList);
        if (Array.isArray(actList)) setActivities(actList);
        if (Array.isArray(assList)) setAssignments(assList);
        const compPayload = compRes?.data || compRes;
        if (compPayload && Array.isArray(compPayload.profiles)) {
          setCompetencyData(compPayload as StudentCompetencyDashboard);
        }
        const goalsPayload = goalRes?.goals || goalRes?.data?.goals;
        if (Array.isArray(goalsPayload)) {
          setGoals(goalsPayload);
        }
        const certPayload = certRes?.data || certRes;
        if (certPayload) {
          if (Array.isArray(certPayload.certificates)) setCertificates(certPayload.certificates);
          if (Array.isArray(certPayload.courseEligibilities)) setCourseEligibilities(certPayload.courseEligibilities);
          if (Array.isArray(certPayload.programmeEligibilities)) setProgrammeEligibilities(certPayload.programmeEligibilities);
        }
        const stPayload = stAnalyticsRes?.data || stAnalyticsRes;
        if (stPayload && stPayload.summary) {
          setStudentAnalytics(stPayload as StudentAnalyticsData);
        }
      } catch {
        // Non-blocking fallback when bookmark/activity feeds are unavailable
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch progress metrics.');
    } finally {
      setLoading(false);
    }
  }, [analyticsCourseId, analyticsStartDate, analyticsEndDate]);

  useEffect(() => {
    void fetchProgress();
  }, [fetchProgress]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'courseTitle' ? 'asc' : 'desc');
    }
  };

  const rawCourseList = useMemo(() => progress?.courseProgress || [], [progress]);

  const filteredAndSortedCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = rawCourseList.filter((item) => {
      const matchesSearch =
        !q ||
        item.courseTitle.toLowerCase().includes(q) ||
        (item.programmeTitle || '').toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'COMPLETED' ? item.isCompleted : !item.isCompleted);
      return matchesSearch && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      const factor = sortDir === 'asc' ? 1 : -1;
      if (sortField === 'courseTitle') {
        return a.courseTitle.localeCompare(b.courseTitle) * factor;
      }
      if (sortField === 'quizzesAttempted') {
        return ((a.quizzesAttempted || 0) - (b.quizzesAttempted || 0)) * factor;
      }
      return ((a.completionPercentage || 0) - (b.completionPercentage || 0)) * factor;
    });
  }, [rawCourseList, searchQuery, statusFilter, sortField, sortDir]);

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading your progress metrics..." className="py-24" />;
  }

  if (error && !progress) {
    return (
      <ErrorState
        title="Could Not Load Progress Report"
        message={error}
        onRetry={fetchProgress}
      />
    );
  }

  const courseList = rawCourseList;
  const overallRate = progress?.overallCompletionRate || 0;
  const avgQuiz = progress?.averageQuizScore || 0;

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="info" size="sm">
                Employability Analytics
              </Badge>
              <span className="text-xs text-slate-500 font-medium">
                Verified Database Records
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Learning Progress & Performance
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
              Real-time measurement of curriculum completion, objective assessment scores, and career skill milestone achievements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<Download className="w-4 h-4" />}
              onClick={async () => {
                const params = new URLSearchParams({ format: 'csv' });
                if (analyticsCourseId) params.set('courseId', analyticsCourseId);
                if (analyticsStartDate) params.set('startDate', analyticsStartDate);
                if (analyticsEndDate) params.set('endDate', analyticsEndDate);
                const token = tokenStorage.get();
                const res = await fetch(`/api/v1/student/analytics?${params.toString()}`, {
                  headers: token ? { Authorization: `Bearer ${token}` } : {},
                  credentials: 'include',
                });
                if (!res.ok) return;
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'student_learning_analytics.csv';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
              }}
            >
              Export CSV
            </Button>

            <Button
              variant="primary"
              size="sm"
              icon={<BookOpen className="w-4 h-4" />}
              onClick={() => navigate('/student/my-courses')}
            >
              My Courses
            </Button>
          </div>
        </div>

        {/* Date & Course Analytics Filters */}
        <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <Select
            aria-label="Filter analytics by course"
            value={analyticsCourseId}
            onChange={(e) => setAnalyticsCourseId(e.target.value)}
            options={[
              { value: '', label: 'All Enrolled Courses' },
              ...courseList.map((c) => ({ value: c.courseId, label: c.courseTitle })),
            ]}
          />
          <Input
            type="date"
            aria-label="Analytics start date"
            value={analyticsStartDate}
            onChange={(e) => setAnalyticsStartDate(e.target.value)}
          />
          <Input
            type="date"
            aria-label="Analytics end date"
            value={analyticsEndDate}
            onChange={(e) => setAnalyticsEndDate(e.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setAnalyticsCourseId('');
              setAnalyticsStartDate('');
              setAnalyticsEndDate('');
            }}
          >
            Reset Period
          </Button>
        </div>
      </div>

      {/* Aggregate Metric Tiles Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Overall Completion */}
        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Overall Completion
              </span>
              <span className="text-2xl font-black text-slate-900 leading-tight tabular-nums mt-1 block">
                {overallRate}%
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Across all enrolled modules
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* Metric 2: Lessons Completed */}
        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Lessons Completed
              </span>
              <span className="text-2xl font-black text-slate-900 leading-tight tabular-nums mt-1 block">
                {progress?.totalLessonsCompleted || 0}
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Total units finished
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* Metric 3: Quizzes Attempted */}
        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Quizzes Evaluated
              </span>
              <span className="text-2xl font-black text-slate-900 leading-tight tabular-nums mt-1 block">
                {progress?.quizzesAttemptedCount || 0}
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Objective submissions
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <Target className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* Metric 4: Average Quiz Score */}
        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Avg Assessment Score
              </span>
              <span className="text-2xl font-black text-slate-900 leading-tight tabular-nums mt-1 block">
                {avgQuiz}%
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Weighted assessment avg
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Real-Data Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-slate-200">
          <CardHeader>
            <CardTitle className="text-base">Course Completion & Quiz Comparison</CardTitle>
            <CardDescription>
              Proportional syllabus completion across each enrolled course
            </CardDescription>
          </CardHeader>
          <CardContent>
            <HorizontalBarChart
              defaultMax={100}
              emptyMessage="Enroll in a course to visualize syllabus progress."
              data={courseList.map((item) => ({
                label: item.courseTitle,
                value: item.completionPercentage,
                formattedValue: `${item.completionPercentage}%`,
                hint:
                  item.averageQuizScore !== undefined
                    ? `${item.completedLessons}/${item.totalLessons} lessons • Avg quiz ${item.averageQuizScore}%`
                    : `${item.completedLessons}/${item.totalLessons} lessons`,
                tone: item.isCompleted ? 'emerald' : 'sky',
              }))}
            />
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base">Readiness Benchmarks</CardTitle>
            <CardDescription>Overall curriculum & score targets</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-around gap-4 py-4">
            <RadialProgress
              percentage={overallRate}
              label="Syllabus Pace"
              sublabel="Target: 100%"
              tone="sky"
              size={104}
            />
            <RadialProgress
              percentage={avgQuiz}
              label="Quiz Mastery"
              sublabel="Pass: ≥70%"
              tone={avgQuiz >= 70 ? 'emerald' : 'amber'}
              size={104}
            />
          </CardContent>
        </Card>
      </div>

      {/* Real-Time Learning Activity Trend & Event Breakdown */}
      {studentAnalytics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Lesson Completion &amp; Study Activity Trend</CardTitle>
              <CardDescription>
                Time-bucketed completions and engagement events ({studentAnalytics.summary.lessonsCompletedInRange} lessons completed in period)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <VerticalTrendChart
                primaryLabel="Lessons Completed"
                secondaryLabel="Study Activities"
                emptyMessage="No completed lessons or recorded study activities in the selected date window."
                data={(studentAnalytics.activityTrend || []).map((t) => ({
                  label: t.bucket,
                  primary: t.lessonsCompleted,
                  secondary: t.activitiesCount,
                }))}
              />
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Learning Engagement Breakdown</CardTitle>
              <CardDescription>
                Verified learning actions, certificates ({studentAnalytics.summary.certificatesIssued}), and goals ({studentAnalytics.summary.achievedLearningGoals} achieved)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <HorizontalBarChart
                emptyMessage="No learning activity events recorded for the selected filters."
                data={(studentAnalytics.activityBreakdown || []).map((item) => ({
                  label: item.eventType.replace(/_/g, ' '),
                  value: item.count,
                  formattedValue: `${item.count}`,
                  tone: 'indigo',
                }))}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Course Breakdown Table Card */}
      <Card className="border-slate-200">
        <CardHeader>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-sky-600" />
                Course-by-Course Milestone Breakdown
              </CardTitle>
              <CardDescription>
                Search, filter, and sort detailed syllabus progress and quiz performance for each enrolled course.
              </CardDescription>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="w-full sm:w-56">
                <Input
                  placeholder="Filter courses..."
                  aria-label="Filter progress table"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  icon={<Search className="w-4 h-4" />}
                />
              </div>
              <div className="w-full sm:w-44">
                <Select
                  aria-label="Filter by completion status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'IN_PROGRESS' | 'COMPLETED')}
                  options={[
                    { value: 'ALL', label: 'All Statuses' },
                    { value: 'IN_PROGRESS', label: 'In Progress' },
                    { value: 'COMPLETED', label: 'Completed' },
                  ]}
                />
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableTableHead
                  label="Course"
                  active={sortField === 'courseTitle'}
                  direction={sortDir}
                  onSort={() => handleSort('courseTitle')}
                />
                <TableHead>Lessons Completed</TableHead>
                <SortableTableHead
                  label="Syllabus Progress"
                  active={sortField === 'completionPercentage'}
                  direction={sortDir}
                  onSort={() => handleSort('completionPercentage')}
                />
                <SortableTableHead
                  label="Quizzes Taken"
                  active={sortField === 'quizzesAttempted'}
                  direction={sortDir}
                  onSort={() => handleSort('quizzesAttempted')}
                />
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAndSortedCourses.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-xs text-slate-400">
                    {courseList.length === 0
                      ? 'No active course enrollments found. Enroll in a course from the catalogue to start tracking progress.'
                      : 'No courses match your current filter criteria.'}
                  </TableCell>
                </TableRow>
              ) : (
                filteredAndSortedCourses.map((item) => (
                  <TableRow key={item.courseId}>
                    <TableCell>
                      <div className="min-w-[220px] max-w-md">
                        <p className="font-bold text-slate-900 text-xs leading-snug">
                          {item.courseTitle}
                        </p>
                        {item.programmeTitle && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {item.programmeTitle}
                          </p>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {item.completedLessons} of {item.totalLessons} lessons
                    </TableCell>

                    <TableCell>
                      <div className="w-36 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 tabular-nums">
                          <span>{item.completionPercentage}%</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-1.5 rounded-full ${
                              item.isCompleted ? 'bg-emerald-500' : 'bg-sky-600'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, item.completionPercentage))}%` }}
                          />
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="text-xs text-slate-600 tabular-nums">
                      {item.quizzesAttempted} {item.quizzesAttempted === 1 ? 'quiz' : 'quizzes'}
                      {item.averageQuizScore !== undefined && (
                        <span className="text-[11px] text-slate-400 block font-mono">
                          (avg {item.averageQuizScore}%)
                        </span>
                      )}
                    </TableCell>

                    <TableCell>
                      {item.isCompleted ? (
                        <Badge variant="success" size="sm">
                          Completed
                        </Badge>
                      ) : (
                        <Badge variant="info" size="sm">
                          In Progress
                        </Badge>
                      )}
                    </TableCell>

                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="xs"
                        icon={<ArrowRight className="w-3.5 h-3.5" />}
                        onClick={() => navigate(`/student/learn/${item.courseId}`)}
                      >
                        Open Hub
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Saved Bookmarks & Learning Activity Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-amber-500" />
              Saved Lesson Bookmarks
            </CardTitle>
            <CardDescription>
              Lessons you bookmarked for quick revision across your enrolled courses.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {bookmarks.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No bookmarked lessons yet. Use the Bookmark button inside any lesson to save it here.
              </p>
            ) : (
              bookmarks.slice(0, 6).map((bm) => (
                <div
                  key={bm.id}
                  className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {bm.lesson?.title || 'Saved Lesson'}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {bm.course?.title || 'Enrolled Course'}
                    </p>
                  </div>
                  {bm.courseId && bm.lessonId && (
                    <Button
                      variant="outline"
                      size="xs"
                      icon={<Play className="w-3 h-3" />}
                      onClick={() => navigate(`/student/learn/${bm.courseId}/lessons/${bm.lessonId}`)}
                    >
                      Open
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="w-4 h-4 text-sky-600" />
              Recent Study Activity
            </CardTitle>
            <CardDescription>
              Database-verified timeline of your enrollments, lesson views, downloads, and completions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {activities.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Your recent study events will appear here as you open lessons and complete modules.
              </p>
            ) : (
              activities.slice(0, 6).map((act) => (
                <div
                  key={act.id}
                  className="p-3 rounded-lg border border-slate-100 bg-white flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" size="sm" className="text-[10px]">
                        {act.activityType.replace(/_/g, ' ')}
                      </Badge>
                      <span className="text-xs font-semibold text-slate-800 truncate">
                        {act.lesson?.title || act.title || act.course?.title || 'Learning Event'}
                      </span>
                    </div>
                    {act.course?.title && (
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">{act.course.title}</p>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">
                    {new Date(act.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Assignments & Trainer Feedback Summary */}
      {assignments.length > 0 && (
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base">Assignments, Grades & Trainer Feedback</CardTitle>
            <CardDescription>
              Coursework scores and constructive evaluation comments from your course trainers.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {assignments.map((ass) => (
              <div
                key={ass.id}
                className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">{ass.title}</p>
                  <p className="text-[11px] text-slate-500">{ass.course?.title || 'Enrolled Course'}</p>
                  {ass.mySubmission?.feedback && (
                    <p className="text-slate-700 mt-1">
                      <strong>Feedback:</strong> {ass.mySubmission.feedback}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={ass.mySubmission?.status === 'GRADED' ? 'success' : 'warning'} size="sm">
                    {ass.mySubmission?.status || 'NOT_SUBMITTED'}
                  </Badge>
                  {ass.mySubmission?.score !== null && ass.mySubmission?.score !== undefined && (
                    <span className="font-extrabold text-emerald-700 tabular-nums">
                      {ass.mySubmission.score} / {ass.maxScore}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Employability Competency Profile & Evidence Portfolio (Phase 10) */}
      {competencyData && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <Award className="w-5 h-5 text-sky-600" />
                Employability Competency Profile
              </h2>
              <p className="text-xs text-slate-500">
                Competencies are earned strictly through verified assessments, rubric grading, and trainer evaluations — never lesson clicks alone.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEvidenceCompId(competencyData.profiles[0]?.competency.id || '');
                setEvidenceError(null);
                setEvidenceModalOpen(true);
              }}
            >
              Submit Portfolio Evidence
            </Button>
          </div>

          {evidenceFeedbackMsg && (
            <Alert variant="success" title="Evidence Recorded" onClose={() => setEvidenceFeedbackMsg(null)}>
              {evidenceFeedbackMsg}
            </Alert>
          )}

          {/* Strengths vs Development Areas Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="border-emerald-200 bg-emerald-50/40">
              <CardContent className="p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Demonstrated Strengths
                </p>
                <p className="text-2xl font-extrabold text-emerald-800 mt-1 tabular-nums">
                  {competencyData.summary.demonstratedCount} / {competencyData.summary.totalCompetencies}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {competencyData.strengths.length === 0 ? (
                    <span className="text-xs text-slate-500">Complete mapped assessments ≥75% to demonstrate strengths.</span>
                  ) : (
                    competencyData.strengths.map((s) => (
                      <Badge key={s.competency.id} variant="success" size="sm">
                        {s.competency.name} ({s.proficiencyScore}%)
                      </Badge>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border-amber-200 bg-amber-50/40">
              <CardContent className="p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  Developing Areas
                </p>
                <p className="text-2xl font-extrabold text-amber-800 mt-1 tabular-nums">
                  {competencyData.summary.developingCount}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {competencyData.developmentAreas.length === 0 ? (
                    <span className="text-xs text-slate-500">No competencies currently in Developing stage.</span>
                  ) : (
                    competencyData.developmentAreas.map((d) => (
                      <Badge key={d.competency.id} variant="warning" size="sm">
                        {d.competency.name} ({d.proficiencyScore}%)
                      </Badge>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-slate-50/60">
              <CardContent className="p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Not Yet Demonstrated
                </p>
                <p className="text-2xl font-extrabold text-slate-800 mt-1 tabular-nums">
                  {competencyData.summary.notYetDemonstratedCount}
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  {competencyData.summary.totalEvidenceCount} verified &amp; portfolio evidence records logged.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* All Competency Cards */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Competency Attainment Matrix</CardTitle>
              <CardDescription>
                Real-time breakdown across all {competencyData.profiles.length} employability skills.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {competencyData.profiles.map((entry) => {
                const statusBadgeVariant = (st: CompetencyStatus) =>
                  st === 'DEMONSTRATED' ? 'success' : st === 'DEVELOPING' ? 'warning' : 'outline';
                return (
                  <div
                    key={entry.competency.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono text-slate-400">{entry.competency.code}</span>
                        <h4 className="text-sm font-bold text-slate-900">{entry.competency.name}</h4>
                      </div>
                      <Badge variant={statusBadgeVariant(entry.status)} size="sm">
                        {entry.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">{entry.competency.description}</p>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          entry.status === 'DEMONSTRATED'
                            ? 'bg-emerald-500'
                            : entry.status === 'DEVELOPING'
                            ? 'bg-amber-500'
                            : 'bg-slate-300'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(4, entry.proficiencyScore))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Score: <strong>{entry.proficiencyScore}%</strong></span>
                      <span>Evidence records: <strong>{entry.evidenceCount}</strong></span>
                    </div>
                    {entry.latestFeedback && (
                      <p className="text-xs text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-100">
                        <strong>Latest Feedback:</strong> {entry.latestFeedback}
                      </p>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Recommendations & Evidence Timeline */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Recommended Next Actions</CardTitle>
                <CardDescription>
                  Targeted assessments and portfolio tasks to elevate Developing skills.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {competencyData.recommendations.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    Outstanding work — all mapped competencies are currently Demonstrated!
                  </p>
                ) : (
                  competencyData.recommendations.map((rec) => (
                    <div
                      key={rec.competencyId}
                      className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{rec.actionTitle}</p>
                        <p className="text-slate-600 mt-0.5">{rec.actionDescription}</p>
                      </div>
                      {rec.courseId && (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => navigate(`/student/courses/${rec.courseId}`)}
                          className="shrink-0"
                        >
                          Open Course
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Verified Evidence History</CardTitle>
                <CardDescription>
                  Chronological audit log of quizzes, graded assignments, rubrics, and trainer evaluations.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 max-h-80 overflow-y-auto">
                {competencyData.evidences.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No competency evidence recorded yet.
                  </p>
                ) : (
                  competencyData.evidences.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-start justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge variant="info" size="sm">{ev.competency?.name || 'Skill'}</Badge>
                          <span className="text-[10px] font-mono text-slate-400">
                            {ev.sourceType.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="font-semibold text-slate-900 mt-1">{ev.title}</p>
                        {ev.feedback && <p className="text-slate-600 mt-0.5">{ev.feedback}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        <Badge
                          variant={
                            ev.achievedStatus === 'DEMONSTRATED'
                              ? 'success'
                              : ev.achievedStatus === 'DEVELOPING'
                              ? 'warning'
                              : 'outline'
                          }
                          size="sm"
                        >
                          {ev.achievedStatus.replace(/_/g, ' ')}
                        </Badge>
                        <p className="text-[10px] text-slate-400 mt-1">
                          {new Date(ev.evaluatedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Submit Portfolio Evidence Modal */}
      {evidenceModalOpen && competencyData && (
        <Modal
          isOpen={evidenceModalOpen}
          onClose={() => setEvidenceModalOpen(false)}
          title="Submit Portfolio Evidence"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!evidenceCompId) return;
              setSubmittingEvidence(true);
              setEvidenceError(null);
              try {
                await api.post(`/api/v1/student/competencies/${evidenceCompId}/evidence`, {
                  title: evidenceTitle.trim(),
                  ...(evidenceCourseId ? { courseId: evidenceCourseId } : {}),
                  ...(evidenceArtifactUrl.trim() ? { artifactUrl: evidenceArtifactUrl.trim() } : {}),
                  reflection: evidenceReflection.trim(),
                });
                setEvidenceModalOpen(false);
                setEvidenceTitle('');
                setEvidenceArtifactUrl('');
                setEvidenceReflection('');
                setEvidenceFeedbackMsg('Portfolio evidence submitted and logged as Developing pending trainer verification.');
                await fetchProgress();
              } catch (err: unknown) {
                setEvidenceError(err instanceof Error ? err.message : 'Unable to submit evidence.');
              } finally {
                setSubmittingEvidence(false);
              }
            }}
            className="space-y-4 text-xs"
          >
            {evidenceError && (
              <Alert variant="danger" title="Submission Failed">
                {evidenceError}
              </Alert>
            )}
            <Select
              label="Target Competency"
              value={evidenceCompId}
              onChange={(e) => setEvidenceCompId(e.target.value)}
              options={competencyData.profiles.map((p) => ({
                value: p.competency.id,
                label: `${p.competency.code} — ${p.competency.name}`,
              }))}
            />
            <Input
              label="Evidence Title"
              value={evidenceTitle}
              onChange={(e) => setEvidenceTitle(e.target.value)}
              placeholder="e.g. Sprint Retrospective Facilitation Summary"
              required
            />
            {courseList.length > 0 && (
              <Select
                label="Related Course (Optional)"
                value={evidenceCourseId}
                onChange={(e) => setEvidenceCourseId(e.target.value)}
                options={[
                  { value: '', label: 'General Portfolio Evidence' },
                  ...courseList.map((c) => ({ value: c.courseId, label: c.courseTitle })),
                ]}
              />
            )}
            <Input
              label="Artifact Link / Document URL (Optional)"
              value={evidenceArtifactUrl}
              onChange={(e) => setEvidenceArtifactUrl(e.target.value)}
              placeholder="https://..."
            />
            <Textarea
              label="Observable Behavior & Reflection *"
              value={evidenceReflection}
              onChange={(e) => setEvidenceReflection(e.target.value)}
              placeholder="Describe how you demonstrated this competency and what outcome was achieved..."
              rows={3}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEvidenceModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={submittingEvidence}>
                Submit Evidence
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Learning Goals & Progress Tracking (Phase 11) */}
      <Card className="border-slate-200">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Personal Learning Goals &amp; Progress</CardTitle>
            <CardDescription>
              Set measurable targets tied to your enrolled courses, assessments, and competencies.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setGoalMessage(null);
              if (!goalCourseId && courseList.length > 0 && courseList[0]) {
                setGoalCourseId(courseList[0].courseId);
              }
              setGoalModalOpen(true);
            }}
          >
            Add Learning Goal
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {goalMessage && (
            <Alert variant="success" title="Learning Goal Updated" onClose={() => setGoalMessage(null)}>
              {goalMessage}
            </Alert>
          )}
          {goals.length === 0 ? (
            <p className="text-slate-500 py-2">
              No personal learning goals configured yet. Create a goal to track completion, quiz mastery, or competency targets.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {goals.map((g) => (
                <div key={g.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{g.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {g.goalType.replace(/_/g, ' ')}
                        {g.targetCourseTitle ? ` · ${g.targetCourseTitle}` : ''}
                        {g.targetCompetencyName ? ` · ${g.targetCompetencyName}` : ''}
                      </p>
                    </div>
                    <Badge variant={g.isAchieved ? 'success' : 'info'} size="sm">
                      {g.isAchieved ? 'Achieved' : `${g.progressPercentage}%`}
                    </Badge>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${g.isAchieved ? 'bg-emerald-500' : 'bg-sky-600'}`}
                      style={{ width: `${Math.min(100, g.progressPercentage)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      Verified Progress: <strong>{g.currentValue}</strong> / {g.targetValue}
                    </span>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      className="text-rose-600"
                      onClick={async () => {
                        await api.delete(`/api/v1/student/goals/${g.id}`);
                        setGoalMessage('Learning goal removed.');
                        await fetchProgress();
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {goalModalOpen && (
        <Modal
          isOpen={goalModalOpen}
          onClose={() => setGoalModalOpen(false)}
          title="Set Personal Learning Goal"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingGoal(true);
              try {
                await api.post('/api/v1/student/goals', {
                  title: goalTitle.trim(),
                  goalType,
                  targetValue: Number(goalTargetValue) || 100,
                  ...(goalType === 'COURSE_COMPLETION' && goalCourseId ? { targetCourseId: goalCourseId } : {}),
                  ...(goalType === 'COMPETENCY_TARGET' && goalCompId ? { targetCompetencyId: goalCompId } : {}),
                });
                setGoalTitle('');
                setGoalModalOpen(false);
                setGoalMessage('Learning goal saved and tracking live database progress.');
                await fetchProgress();
              } finally {
                setSavingGoal(false);
              }
            }}
            className="space-y-3 text-xs"
          >
            <Input
              label="Goal Title *"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="e.g. Reach 80% Problem-Solving proficiency"
              required
            />
            <Select
              label="Goal Metric Type"
              value={goalType}
              onChange={(e) => setGoalType(e.target.value as LearningGoalType)}
              options={[
                { value: 'COURSE_COMPLETION', label: 'Course Completion (%)' },
                { value: 'COMPETENCY_TARGET', label: 'Competency Proficiency (%)' },
                { value: 'ASSESSMENT_SCORE', label: 'Quiz Score Target (%)' },
                { value: 'LESSONS_COMPLETED', label: 'Lessons Completed (Count)' },
                { value: 'CUSTOM', label: 'Custom Milestone' },
              ]}
            />
            {goalType === 'COURSE_COMPLETION' && courseList.length > 0 && (
              <Select
                label="Target Course"
                value={goalCourseId}
                onChange={(e) => setGoalCourseId(e.target.value)}
                options={courseList.map((c) => ({ value: c.courseId, label: c.courseTitle }))}
              />
            )}
            {goalType === 'COMPETENCY_TARGET' && competencyData && (
              <Select
                label="Target Competency"
                value={goalCompId || competencyData.profiles[0]?.competency.id || ''}
                onChange={(e) => setGoalCompId(e.target.value)}
                options={competencyData.profiles.map((p) => ({
                  value: p.competency.id,
                  label: `${p.competency.code} — ${p.competency.name}`,
                }))}
              />
            )}
            <Input
              type="number"
              label="Target Value"
              min={1}
              max={1000}
              value={goalTargetValue}
              onChange={(e) => setGoalTargetValue(e.target.value)}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="xs" onClick={() => setGoalModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="xs" isLoading={savingGoal}>
                Save Goal
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Certificates & Verified Employability Achievements */}
      <Card className="border-slate-200">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-sky-600" />
              Certificates &amp; Verified Achievements
            </CardTitle>
            <CardDescription>
              Earn trustworthy credentials upon completing 100% of curriculum lessons, required assessments, and competency standards.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/verify')}
          >
            Public Verification Registry
          </Button>
        </CardHeader>

        <CardContent className="space-y-5 text-xs">
          {certFeedbackMsg && (
            <Alert variant="success" title="Certificate Updated" onClose={() => setCertFeedbackMsg(null)}>
              {certFeedbackMsg}
            </Alert>
          )}
          {certErrorMsg && (
            <Alert variant="danger" title="Certificate Action Failed" onClose={() => setCertErrorMsg(null)}>
              {certErrorMsg}
            </Alert>
          )}

          {/* Issued & Revoked Certificates History */}
          {certificates.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                My Certificate History ({certificates.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className={`p-4 rounded-xl border space-y-2.5 ${
                      cert.status === 'REVOKED'
                        ? 'border-rose-200 bg-rose-50/40'
                        : 'border-emerald-200 bg-emerald-50/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900 text-sm">{cert.courseTitle}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {cert.certificateNumber} · Issued {new Date(cert.issuedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge variant={cert.status === 'ISSUED' ? 'success' : 'danger'} size="sm">
                        {cert.status}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                      <span>Verification Code: <strong className="font-mono text-slate-900">{cert.verificationCode}</strong></span>
                      {cert.assessmentAverage !== null && cert.assessmentAverage !== undefined && (
                        <span>· Assessment Avg: {cert.assessmentAverage}%</span>
                      )}
                    </div>

                    {cert.status === 'REVOKED' && cert.revocationReason && (
                      <p className="text-[11px] text-rose-700 font-medium">
                        Revocation Reason: {cert.revocationReason}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        type="button"
                        variant="primary"
                        size="xs"
                        isLoading={downloadingCertId === cert.id}
                        icon={<Download className="w-3.5 h-3.5" />}
                        onClick={async () => {
                          setDownloadingCertId(cert.id);
                          setCertErrorMsg(null);
                          try {
                            const token = tokenStorage.get();
                            const res = await fetch(`/api/v1/certificates/${cert.id}/download`, {
                              headers: token ? { Authorization: `Bearer ${token}` } : {},
                              credentials: 'include',
                            });
                            if (!res.ok) throw new Error('Unable to download certificate PDF.');
                            const blob = await res.blob();
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `${cert.certificateNumber}.pdf`;
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                          } catch (err: unknown) {
                            setCertErrorMsg(
                              err instanceof Error ? err.message : 'Download failed.'
                            );
                          } finally {
                            setDownloadingCertId(null);
                          }
                        }}
                      >
                        Download PDF
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        icon={<ExternalLink className="w-3.5 h-3.5" />}
                        onClick={() => navigate(`/verify/${encodeURIComponent(cert.verificationCode)}`)}
                      >
                        Verify Credential
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Course & Programme Eligibility Tracker */}
          {(courseEligibilities.length > 0 || programmeEligibilities.length > 0) && (
            <div className="space-y-2.5">
              <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                Eligibility Checklist
              </h4>
              <div className="space-y-2.5">
                {[...courseEligibilities, ...programmeEligibilities].map((elig) => (
                  <div
                    key={`${elig.targetType}-${elig.targetId}`}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" size="sm">{elig.targetType}</Badge>
                        <span className="font-bold text-slate-900">{elig.targetTitle}</span>
                        {elig.existingCertificateStatus && (
                          <Badge
                            variant={elig.existingCertificateStatus === 'ISSUED' ? 'success' : 'danger'}
                            size="sm"
                          >
                            {elig.existingCertificateStatus} ({elig.existingCertificateNumber})
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600">
                        Completion: {elig.completionPercentage}% ({elig.completedLessons}/{elig.totalLessons} lessons)
                        {elig.totalQuizzes > 0 ? ` · Quizzes Passed: ${elig.passedQuizzes}/${elig.totalQuizzes}` : ''}
                        {elig.requireCompetency ? ' · Competency Verification Required' : ''}
                      </p>
                      {!elig.isEligible && elig.reasons.length > 0 && (
                        <p className="text-[11px] text-amber-700 font-medium">
                          Remaining: {elig.reasons[0]}
                        </p>
                      )}
                    </div>

                    {elig.isEligible && !elig.existingCertificateId && (
                      <Button
                        type="button"
                        variant="primary"
                        size="xs"
                        isLoading={claimingTargetId === elig.targetId}
                        onClick={async () => {
                          setClaimingTargetId(elig.targetId);
                          setCertErrorMsg(null);
                          setCertFeedbackMsg(null);
                          try {
                            const endpoint =
                              elig.targetType === 'PROGRAMME'
                                ? `/api/v1/certificates/programmes/${elig.targetId}/claim`
                                : `/api/v1/certificates/courses/${elig.targetId}/claim`;
                            await api.post(endpoint);
                            setCertFeedbackMsg(`Certificate issued for "${elig.targetTitle}".`);
                            await fetchProgress();
                          } catch (err: unknown) {
                            setCertErrorMsg(
                              err instanceof Error ? err.message : 'Unable to claim certificate.'
                            );
                          } finally {
                            setClaimingTargetId(null);
                          }
                        }}
                      >
                        Claim Certificate
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {certificates.length === 0 && courseEligibilities.length === 0 && (
            <div className="p-4 rounded-xl bg-gradient-to-r from-sky-50 via-slate-50 to-indigo-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Verified Employability Credential
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Complete 100% of curriculum milestones and pass course assessments to unlock verified certificates.
                </p>
              </div>
              <Button variant="primary" size="sm" onClick={() => navigate('/student/courses')}>
                Explore Catalogue
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
