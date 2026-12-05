import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { InstructorStudentProgressItem } from '../../types/lms';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Input,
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
  EmptyState,
  DonutChart,
  RadialProgress,
} from '../../components/ui';
import {
  TrendingUp,
  ArrowLeft,
  Search,
  Users,
  CheckCircle,
  AlertTriangle,
  BookOpen,
  ShieldAlert,
  FileBarChart2,
} from 'lucide-react';
import { StudentReportModal } from './StudentReportModal';

interface CourseProgressResponse {
  course: {
    id: string;
    title: string;
    totalPublishedLessons: number;
  };
  overview: {
    totalStudents: number;
    activeStudents: number;
    completedStudents: number;
    averageCompletionPercentage: number;
  };
  pagination: {
    page: number;
    limit: number;
    totalCount: number;
    totalPages: number;
  };
  students: InstructorStudentProgressItem[];
}

export const CourseProgressPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();

  const [data, setData] = useState<CourseProgressResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | string>('ALL');
  const [isForbidden, setIsForbidden] = useState(false);
  const [sortField, setSortField] = useState<'name' | 'progressPercentage' | 'quizzesEvaluatedCount'>('progressPercentage');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [reportStudentId, setReportStudentId] = useState<string | null>(null);

  const handleSort = (field: 'name' | 'progressPercentage' | 'quizzesEvaluatedCount') => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'name' ? 'asc' : 'desc');
    }
  };

  const sortedStudents = useMemo(() => {
    const raw = data?.students || [];
    return [...raw].sort((a, b) => {
      const factor = sortDir === 'asc' ? 1 : -1;
      if (sortField === 'name') {
        return a.name.localeCompare(b.name) * factor;
      }
      if (sortField === 'quizzesEvaluatedCount') {
        return (a.quizzesEvaluatedCount - b.quizzesEvaluatedCount) * factor;
      }
      return (a.progressPercentage - b.progressPercentage) * factor;
    });
  }, [data, sortField, sortDir]);

  const fetchProgress = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    setIsForbidden(false);

    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'ALL') params.status = statusFilter;

      const queryString = new URLSearchParams(params).toString();
      const url = `/api/v1/instructor/courses/${courseId}/progress${queryString ? `?${queryString}` : ''}`;

      const res = await api.get<any>(url);
      const payload: CourseProgressResponse = res?.data || res;
      setData(payload);
    } catch (err: any) {
      if (err?.statusCode === 403 || err?.message?.toLowerCase().includes('permission') || err?.message?.toLowerCase().includes('forbidden')) {
        setIsForbidden(true);
        setError('Authorization Failure: You do not have permission to view progress for this course.');
      } else {
        setError(err instanceof Error ? err.message : 'Failed to fetch course progress.');
      }
    } finally {
      setLoading(false);
    }
  }, [courseId, search, statusFilter]);

  useEffect(() => {
    fetchProgress();
  }, [fetchProgress]);

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading student progress analytics..." className="py-24" />;
  }

  if (isForbidden) {
    return (
      <div className="max-w-2xl mx-auto py-12 space-y-4">
        <Card className="border-rose-200 bg-rose-50/50">
          <CardContent className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-rose-950">Student Progress Access Denied</h2>
              <p className="text-xs sm:text-sm text-rose-700 mt-2 max-w-md mx-auto leading-relaxed">
                You do not have permission to inspect student progress records for this course. Only the assigned instructor may view this data.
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

  const overview = data?.overview || {
    totalStudents: 0,
    activeStudents: 0,
    completedStudents: 0,
    averageCompletionPercentage: 0,
  };

  const students = data?.students || [];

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
            <span className="text-xs font-semibold text-slate-500 truncate max-w-xs">
              {data?.course?.title || 'Course'}
            </span>
          </div>

          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Student Progress & Completion</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Real-time syllabus completion percentages, assessment engagement, and transparent academic intervention signals.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(`/instructor/courses/${courseId}/students`)}
          className="self-start sm:self-auto gap-2"
        >
          <Users className="w-4 h-4" />
          View Roster
        </Button>
      </div>

      {error && (
        <Alert variant="danger" title="Error">
          {error}
        </Alert>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Enrolled</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{overview.totalStudents}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Learners on record</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-sky-100 flex items-center justify-center text-sky-700">
              <Users className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Learners</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{overview.activeStudents}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Currently working through syllabus</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700">
              <BookOpen className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Course Graduations</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{overview.completedStudents}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">100% syllabus completed</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700">
              <CheckCircle className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Class Average Progress</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{overview.averageCompletionPercentage}%</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Across all enrolled students</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center text-purple-700">
              <TrendingUp className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Real-Data Cohort Progress Visualizations */}
      {students.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Cohort Enrollment Breakdown</CardTitle>
              <CardDescription>Active vs completed learners across this course</CardDescription>
            </CardHeader>
            <CardContent>
              <DonutChart
                ariaLabel="Course enrollment breakdown"
                centerValue={overview.totalStudents}
                centerLabel="Learners"
                segments={[
                  { label: 'Active', value: overview.activeStudents, tone: 'sky' },
                  { label: 'Completed', value: overview.completedStudents, tone: 'emerald' },
                  {
                    label: 'Withdrawn / Other',
                    value: Math.max(0, overview.totalStudents - overview.activeStudents - overview.completedStudents),
                    tone: 'slate',
                  },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Cohort Completion Pace</CardTitle>
              <CardDescription>Average syllabus progress and attention flags</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-around gap-4 py-3">
              <RadialProgress
                percentage={overview.averageCompletionPercentage}
                label="Class Progress"
                sublabel={`${overview.completedStudents} finished`}
                tone="sky"
                size={104}
              />
              <RadialProgress
                percentage={
                  overview.totalStudents > 0
                    ? Math.round((students.filter((s) => !s.needsSupport).length / students.length) * 100)
                    : 0
                }
                label="On-Track Rate"
                sublabel={`${students.filter((s) => s.needsSupport).length} flagged`}
                tone="emerald"
                size={104}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filter and Search Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="w-full md:w-96">
            <Input
              type="text"
              placeholder="Search learners by name or email..."
              aria-label="Search learners by name or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
            {['ALL', 'ACTIVE', 'COMPLETED', 'DROPPED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st === 'ALL' ? 'All Learners' : st}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Student Progress Table */}
      {students.length === 0 ? (
        <EmptyState
          icon={<Users className="w-10 h-10 text-slate-400" />}
          title="No Learner Records"
          description="No student progress records match the specified filters."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <SortableTableHead
                label="Learner"
                active={sortField === 'name'}
                direction={sortDir}
                onSort={() => handleSort('name')}
              />
              <TableHead>Enrollment</TableHead>
              <TableHead>Lessons Completed</TableHead>
              <SortableTableHead
                label="Syllabus Progress"
                active={sortField === 'progressPercentage'}
                direction={sortDir}
                onSort={() => handleSort('progressPercentage')}
                className="w-44"
              />
              <SortableTableHead
                label="Quizzes Taken"
                active={sortField === 'quizzesEvaluatedCount'}
                direction={sortDir}
                onSort={() => handleSort('quizzesEvaluatedCount')}
              />
              <TableHead>Intervention Status</TableHead>
              <TableHead className="text-right">Report</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="text-xs">
            {sortedStudents.map((student) => (
              <TableRow key={student.studentId}>
                <TableCell>
                  <div className="font-bold text-slate-900">{student.name}</div>
                  <div className="text-[11px] text-slate-500 font-mono">{student.email}</div>
                </TableCell>

                <TableCell>
                  <Badge
                    variant={
                      student.enrollmentStatus === 'COMPLETED'
                        ? 'success'
                        : student.enrollmentStatus === 'ACTIVE'
                        ? 'info'
                        : 'danger'
                    }
                    size="sm"
                  >
                    {student.enrollmentStatus}
                  </Badge>
                  <div className="text-[10px] text-slate-400 mt-1">
                    {new Date(student.enrolledAt).toLocaleDateString()}
                  </div>
                </TableCell>

                <TableCell className="font-semibold text-slate-800 tabular-nums">
                  {student.completedLessonsCount} / {student.totalLessonsCount}
                </TableCell>

                <TableCell>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 tabular-nums">
                      <span>{student.progressPercentage}%</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          student.progressPercentage >= 100
                            ? 'bg-emerald-600'
                            : student.progressPercentage >= 50
                            ? 'bg-sky-600'
                            : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.min(100, student.progressPercentage)}%` }}
                      />
                    </div>
                  </div>
                </TableCell>

                <TableCell className="font-semibold text-slate-800 tabular-nums">
                  {student.quizzesEvaluatedCount} Evaluated
                </TableCell>

                <TableCell>
                  {student.needsSupport ? (
                    <div className="flex items-center gap-1.5 text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded-md text-[11px] font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span className="truncate max-w-xs" title={student.supportReason || 'Attention required'}>
                        {student.supportReason || 'Needs Academic Support'}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 text-emerald-700 text-[11px] font-medium">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                      On Track
                    </div>
                  )}
                </TableCell>

                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="xs"
                    icon={<FileBarChart2 className="w-3.5 h-3.5" />}
                    onClick={() => setReportStudentId(student.studentId)}
                  >
                    Report
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {courseId && (
        <StudentReportModal
          courseId={courseId}
          studentId={reportStudentId}
          onClose={() => setReportStudentId(null)}
        />
      )}
    </div>
  );
};
