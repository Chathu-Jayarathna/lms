import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { InstructorQuizAnalytics, InstructorQuizAttempt } from '../../types/lms';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Alert,
  Input,
  Select,
  Textarea,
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
  Modal,
  DonutChart,
  RadialProgress,
} from '../../components/ui';
import {
  BarChart2,
  ArrowLeft,
  Award,
  CheckCircle,
  Clock,
  Eye,
  FileCheck,
  ShieldAlert,
  Edit3,
  Save,
  Search,
} from 'lucide-react';

interface QuizResultsResponse {
  quiz: {
    id: string;
    title: string;
    courseId: string;
    courseTitle: string;
    timeLimitMinutes: number;
    maxAttempts: number;
  };
  analytics: InstructorQuizAnalytics;
  attempts: InstructorQuizAttempt[];
}

export const QuizResultsPage: React.FC = () => {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();

  const [data, setData] = useState<QuizResultsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isForbidden, setIsForbidden] = useState(false);

  // Attempt Inspection & Manual Grading State
  const [selectedAttempt, setSelectedAttempt] = useState<any | null>(null);
  const [loadingAttemptDetail, setLoadingAttemptDetail] = useState(false);
  const [isGradingMode, setIsGradingMode] = useState(false);
  const [gradeInputs, setGradeInputs] = useState<Record<string, { marks: number; feedback: string }>>({});
  const [overallFeedback, setOverallFeedback] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);
  const [releasingResults, setReleasingResults] = useState(false);
  const [gradeActionMessage, setGradeActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Table Search, Filter & Sort State
  const [searchQuery, setSearchQuery] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'PASSED' | 'FAILED'>('ALL');
  const [sortField, setSortField] = useState<'student' | 'percentage' | 'submittedAt'>('submittedAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const handleSort = (field: 'student' | 'percentage' | 'submittedAt') => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'student' ? 'asc' : 'desc');
    }
  };

  const fetchResults = useCallback(async () => {
    if (!quizId) return;
    setLoading(true);
    setError(null);
    setIsForbidden(false);

    try {
      const res = await api.get<any>(`/api/v1/instructor/quizzes/${quizId}/results`);
      const payload: QuizResultsResponse = res?.data || res;
      setData(payload);
    } catch (err: any) {
      if (err?.statusCode === 403 || err?.message?.toLowerCase().includes('permission') || err?.message?.toLowerCase().includes('forbidden')) {
        setIsForbidden(true);
        setError('Authorization Failure: You do not have permission to view assessment results for this course.');
      } else {
        setError(err instanceof Error ? err.message : 'Could not fetch quiz results.');
      }
    } finally {
      setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const handleInspectAttempt = async (attempt: InstructorQuizAttempt) => {
    setSelectedAttempt(attempt);
    setLoadingAttemptDetail(true);
    setIsGradingMode(false);
    setGradeActionMessage(null);
    setOverallFeedback('');

    try {
      // Attempt endpoint gives full answer details and questions breakdown
      const res = await api.get<any>(`/api/v1/attempts/${attempt.id}`);
      const detail = res?.attempt || res?.data?.attempt || res?.data || res;
      setSelectedAttempt(detail);

      // Pre-fill grading inputs from results or answers
      const inputs: Record<string, { marks: number; feedback: string }> = {};
      const questionsList = detail?.quiz?.questions || [];
      const answersList = detail?.answers || [];
      const resultsList = detail?.results || [];

      for (const q of questionsList) {
        const foundResult = resultsList.find((r: any) => r.questionId === q.id);
        const foundAnswer = answersList.find((a: any) => a.questionId === q.id);
        inputs[q.id] = {
          marks: foundResult?.marksAwarded ?? foundAnswer?.awardedMarks ?? 0,
          feedback: foundResult?.feedback ?? foundAnswer?.feedback ?? '',
        };
      }
      setGradeInputs(inputs);
    } catch {
      // Use existing item data as fallback
    } finally {
      setLoadingAttemptDetail(false);
    }
  };

  const handleSaveGradeReview = async () => {
    if (!selectedAttempt) return;
    setSavingGrade(true);
    setGradeActionMessage(null);

    try {
      const gradesPayload = Object.entries(gradeInputs).map(([questionId, info]) => ({
        questionId,
        awardedMarks: Math.max(0, Number(info.marks) || 0),
        feedback: info.feedback?.trim() || undefined,
      }));

      const res = await api.patch<any>(`/api/v1/attempts/${selectedAttempt.id}/grade`, {
        grades: gradesPayload,
        overallFeedback: overallFeedback.trim() || undefined,
      });

      const updatedAttempt = res?.attempt || res?.data?.attempt || res?.data;
      if (updatedAttempt) {
        setSelectedAttempt((prev: any) => ({
          ...prev,
          ...updatedAttempt,
        }));
      }

      setGradeActionMessage({
        type: 'success',
        text: 'Assessment grades and qualitative feedback updated and released to learner.',
      });
      setIsGradingMode(false);
      // Refresh dashboard analytics and submissions table
      fetchResults();
    } catch (err: any) {
      setGradeActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update attempt grades.',
      });
    } finally {
      setSavingGrade(false);
    }
  };

  const rawAttempts = useMemo(() => data?.attempts || [], [data]);
  const passingThreshold = (data?.quiz as any)?.passingPercentage ?? 70;

  const filteredAttempts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = rawAttempts.filter((att) => {
      const name = (att.student?.name || '').toLowerCase();
      const email = (att.student?.email || '').toLowerCase();
      const matchesSearch = !q || name.includes(q) || email.includes(q);
      const passed = att.percentage >= passingThreshold;
      const matchesOutcome =
        outcomeFilter === 'ALL' ||
        (outcomeFilter === 'PASSED' ? passed : !passed);
      return matchesSearch && matchesOutcome;
    });

    return [...list].sort((a, b) => {
      const factor = sortDir === 'asc' ? 1 : -1;
      if (sortField === 'student') {
        return (a.student?.name || '').localeCompare(b.student?.name || '') * factor;
      }
      if (sortField === 'percentage') {
        return (a.percentage - b.percentage) * factor;
      }
      const dateA = a.submittedAt ? new Date(a.submittedAt).getTime() : 0;
      const dateB = b.submittedAt ? new Date(b.submittedAt).getTime() : 0;
      return (dateA - dateB) * factor;
    });
  }, [rawAttempts, searchQuery, outcomeFilter, sortField, sortDir, passingThreshold]);

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading assessment results & attempt analytics..." className="py-24" />;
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
              <h2 className="text-xl font-bold text-rose-950">Assessment Results Access Denied</h2>
              <p className="text-xs sm:text-sm text-rose-700 mt-2 max-w-md mx-auto leading-relaxed">
                You do not have permission to inspect results for this assessment. Results are restricted to the authoring instructor.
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

  const quiz = data?.quiz;
  const analytics = data?.analytics || {
    totalAttempts: 0,
    evaluatedCount: 0,
    averageScore: 0,
    passedCount: 0,
    passRate: 0,
  };
  const attempts = data?.attempts || [];

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                if (quiz?.courseId) {
                  navigate(`/instructor/courses/${quiz.courseId}/quizzes`);
                } else {
                  navigate('/instructor/courses');
                }
              }}
              className="gap-1 text-slate-500 hover:text-slate-800 -ml-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Course Quizzes
            </Button>
            <span className="text-slate-300">/</span>
            <span className="text-xs font-semibold text-slate-500 truncate max-w-xs">{quiz?.title}</span>
          </div>

          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Assessment Results & Attempts</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Student submissions, automatic evaluation grades, pass rates, and individual answer reviews.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            variant="secondary"
            size="sm"
            disabled={releasingResults}
            onClick={async () => {
              if (!quizId) return;
              setReleasingResults(true);
              try {
                await api.post(`/api/v1/quizzes/${quizId}/release-results`);
                setGradeActionMessage({ type: 'success', text: 'Results released to students.' });
              } catch (err: unknown) {
                setError(err instanceof Error ? err.message : 'Unable to release results.');
              } finally {
                setReleasingResults(false);
              }
            }}
          >
            {releasingResults ? 'Releasing...' : 'Release Results'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/instructor/quizzes/${quizId}/questions`)}
            className="gap-2"
          >
            <Award className="w-4 h-4 text-purple-600" />
            Edit Question Bank
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Error">
          {error}
        </Alert>
      )}

      {/* Analytics KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Submissions</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{analytics.totalAttempts}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">{analytics.evaluatedCount} fully evaluated</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center text-purple-700">
              <FileCheck className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Class Average Score</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{analytics.averageScore}%</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Objective autograded marks</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-sky-100 flex items-center justify-center text-sky-700">
              <BarChart2 className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pass Rate (≥ 70%)</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{analytics.passRate}%</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">{analytics.passedCount} passing learners</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700">
              <CheckCircle className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Time Limit</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{quiz?.timeLimitMinutes || 30}m</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Max {quiz?.maxAttempts || 3} attempts allowed</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Real-Data Assessment Analytics Visualizations */}
      {attempts.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Class Outcome Distribution</CardTitle>
              <CardDescription>Passing (≥ {passingThreshold}%) vs below-threshold attempts</CardDescription>
            </CardHeader>
            <CardContent>
              <DonutChart
                ariaLabel="Quiz pass and fail distribution"
                centerValue={attempts.length}
                centerLabel="Attempts"
                segments={[
                  { label: 'Passed', value: analytics.passedCount, tone: 'emerald' },
                  {
                    label: 'Below Pass Mark',
                    value: Math.max(0, analytics.evaluatedCount - analytics.passedCount),
                    tone: 'rose',
                  },
                  {
                    label: 'Pending Evaluation',
                    value: Math.max(0, analytics.totalAttempts - analytics.evaluatedCount),
                    tone: 'amber',
                  },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Class Benchmarks</CardTitle>
              <CardDescription>Objective mean score and overall cohort pass rate</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-around gap-4 py-3">
              <RadialProgress
                percentage={analytics.averageScore}
                label="Class Mean"
                sublabel={`${analytics.evaluatedCount} evaluated`}
                tone="sky"
                size={106}
              />
              <RadialProgress
                percentage={analytics.passRate}
                label="Pass Rate"
                sublabel={`Threshold ${passingThreshold}%`}
                tone={analytics.passRate >= 70 ? 'emerald' : 'amber'}
                size={106}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Attempts Table */}
      {attempts.length === 0 ? (
        <EmptyState
          icon={<FileCheck className="w-10 h-10 text-slate-400" />}
          title="No Student Submissions Yet"
          description="Enrolled learners have not submitted any attempts for this quiz assessment."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader className="p-4 sm:p-5 border-b border-slate-100">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <CardTitle className="text-sm font-bold text-slate-900">
                Submission History & Attempt Audit Log ({filteredAttempts.length} of {attempts.length})
              </CardTitle>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="w-full sm:w-56">
                  <Input
                    placeholder="Search learner name or email..."
                    aria-label="Search learner submissions"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    icon={<Search className="w-4 h-4" />}
                  />
                </div>
                <div className="w-full sm:w-44">
                  <Select
                    aria-label="Filter by outcome"
                    value={outcomeFilter}
                    onChange={(e) => setOutcomeFilter(e.target.value as 'ALL' | 'PASSED' | 'FAILED')}
                    options={[
                      { value: 'ALL', label: 'All Outcomes' },
                      { value: 'PASSED', label: 'Passed' },
                      { value: 'FAILED', label: 'Failed / Review' },
                    ]}
                  />
                </div>
              </div>
            </div>
          </CardHeader>

          <Table className="border-0 rounded-none shadow-none">
            <TableHeader>
              <TableRow>
                <SortableTableHead
                  label="Learner"
                  active={sortField === 'student'}
                  direction={sortDir}
                  onSort={() => handleSort('student')}
                />
                <TableHead>Attempt #</TableHead>
                <TableHead>Score / Max</TableHead>
                <SortableTableHead
                  label="Percentage"
                  active={sortField === 'percentage'}
                  direction={sortDir}
                  onSort={() => handleSort('percentage')}
                />
                <TableHead>Outcome</TableHead>
                <SortableTableHead
                  label="Submitted At"
                  active={sortField === 'submittedAt'}
                  direction={sortDir}
                  onSort={() => handleSort('submittedAt')}
                />
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs">
              {filteredAttempts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-xs text-slate-500">
                    No student submissions match your search or outcome filter.
                  </TableCell>
                </TableRow>
              ) : (
                filteredAttempts.map((att) => {
                  const studentName = att.student?.name || 'Student';
                  const studentEmail = att.student?.email || 'N/A';
                  const isPassed = att.percentage >= passingThreshold;

                  return (
                    <TableRow key={att.id}>
                      <TableCell>
                        <div className="font-bold text-slate-900">{studentName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{studentEmail}</div>
                      </TableCell>

                      <TableCell className="font-semibold text-slate-700 tabular-nums">
                        Attempt {att.attemptNumber}
                      </TableCell>

                      <TableCell className="font-semibold text-slate-900 tabular-nums">
                        {att.score} / {att.maxScore}
                      </TableCell>

                      <TableCell className="font-bold text-slate-900 tabular-nums">
                        {att.percentage}%
                      </TableCell>

                      <TableCell>
                        <Badge variant={isPassed ? 'success' : 'danger'} size="sm">
                          {isPassed ? 'Passed' : 'Failed'}
                        </Badge>
                      </TableCell>

                      <TableCell className="text-slate-500 whitespace-nowrap">
                        {att.submittedAt
                          ? new Date(att.submittedAt).toLocaleString()
                          : 'In Progress'}
                      </TableCell>

                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => handleInspectAttempt(att)}
                          icon={<Eye className="w-3.5 h-3.5" />}
                          className="text-sky-700 hover:text-sky-800 font-semibold"
                        >
                          Inspect
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Inspect & Manual Grade Review Modal */}
      {selectedAttempt && (
        <Modal
          isOpen={true}
          onClose={() => {
            setSelectedAttempt(null);
            setIsGradingMode(false);
          }}
          title={`Attempt Review: ${selectedAttempt.student?.name || 'Student'}`}
          size="lg"
          footer={
            <div className="flex items-center justify-between w-full">
              <div>
                {!isGradingMode && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsGradingMode(true)}
                    className="gap-1.5 text-purple-700 border-purple-200 hover:bg-purple-50"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Review & Adjust Grades
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (isGradingMode) {
                      setIsGradingMode(false);
                    } else {
                      setSelectedAttempt(null);
                    }
                  }}
                  disabled={savingGrade}
                >
                  {isGradingMode ? 'Cancel' : 'Close'}
                </Button>

                {isGradingMode && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleSaveGradeReview}
                    disabled={savingGrade}
                    className="gap-1.5 bg-purple-700 hover:bg-purple-800 text-white"
                  >
                    {savingGrade ? (
                      <LoadingSpinner size="sm" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    Save & Release Grade
                  </Button>
                )}
              </div>
            </div>
          }
        >
          <div className="space-y-4 py-2">
            {gradeActionMessage && (
              <Alert
                variant={gradeActionMessage.type === 'success' ? 'success' : 'danger'}
                title={gradeActionMessage.type === 'success' ? 'Success' : 'Grading Error'}
              >
                {gradeActionMessage.text}
              </Alert>
            )}

            {/* Attempt Overview Banner */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Attempt Number</span>
                <span className="font-bold text-slate-900 text-sm">Attempt {selectedAttempt.attemptNumber}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Marks Awarded</span>
                <span className="font-bold text-slate-900 text-sm">{selectedAttempt.score} / {selectedAttempt.maxScore}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Percentage</span>
                <span className="font-bold text-slate-900 text-sm">{selectedAttempt.percentage}%</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Final Outcome</span>
                <Badge variant={selectedAttempt.percentage >= 70 ? 'success' : 'danger'} size="sm" className="mt-0.5">
                  {selectedAttempt.percentage >= 70 ? 'PASSED' : 'FAILED'}
                </Badge>
              </div>
            </div>

            {loadingAttemptDetail ? (
              <LoadingSpinner size="sm" message="Loading question answers..." className="py-8" />
            ) : (
              <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    {isGradingMode ? 'Adjust Marks & Provide Qualitative Feedback' : 'Answers & Evaluation Breakdown'}
                  </h3>
                  {isGradingMode && (
                    <span className="text-[11px] text-purple-700 font-semibold bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                      Instructor Grading Mode
                    </span>
                  )}
                </div>

                {/* Question results breakdown */}
                {(() => {
                  const itemsList =
                    selectedAttempt.results ||
                    selectedAttempt.quiz?.questions?.map((q: any) => {
                      const ans = selectedAttempt.answers?.find((a: any) => a.questionId === q.id);
                      return {
                        questionId: q.id,
                        questionText: q.questionText,
                        marks: q.marks,
                        marksAwarded: ans?.awardedMarks ?? 0,
                        submittedAnswer: ans?.submittedAnswer,
                        feedback: ans?.feedback,
                      };
                    }) ||
                    selectedAttempt.answers ||
                    [];

                  if (itemsList.length === 0) {
                    return (
                      <p className="text-xs text-slate-500 italic text-center py-4">
                        No question breakdown details available for this attempt.
                      </p>
                    );
                  }

                  return itemsList.map((item: any, idx: number) => {
                    const qId = item.questionId || item.id || `q-${idx}`;
                    const maxMarks = item.marks ?? item.maxMarks ?? 10;
                    const currentMarks = isGradingMode
                      ? gradeInputs[qId]?.marks ?? item.marksAwarded ?? item.awardedMarks ?? 0
                      : item.marksAwarded ?? item.awardedMarks ?? 0;
                    const currentFeedback = isGradingMode
                      ? gradeInputs[qId]?.feedback ?? item.feedback ?? ''
                      : item.feedback ?? '';

                    let rawSubmitted = item.submittedAnswer ?? item.selectedOptionId;
                    if (typeof rawSubmitted === 'string') {
                      try {
                        rawSubmitted = JSON.parse(rawSubmitted);
                      } catch {
                        // ignore
                      }
                    }

                    return (
                      <div key={qId} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-800">Question {idx + 1}</span>
                            {item.questionText && (
                              <p className="text-slate-600 mt-0.5 font-medium">{item.questionText}</p>
                            )}
                          </div>
                          {!isGradingMode && (
                            <Badge variant={currentMarks > 0 ? 'success' : 'danger'} size="sm">
                              +{currentMarks} / {maxMarks} marks
                            </Badge>
                          )}
                        </div>

                        {/* Student submitted answer display */}
                        <div className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg font-mono">
                          <span className="font-semibold text-slate-500">Learner's Answer: </span>
                          {rawSubmitted !== undefined && rawSubmitted !== null && rawSubmitted !== ''
                            ? Array.isArray(rawSubmitted)
                              ? rawSubmitted.join(', ')
                              : String(rawSubmitted)
                            : '(No answer submitted)'}
                        </div>

                        {/* Grading Mode Controls */}
                        {isGradingMode ? (
                          <div className="pt-1.5 space-y-2 border-t border-slate-100">
                            <div className="flex items-center gap-2">
                              <label className="text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                                Awarded Marks:
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={maxMarks}
                                step={0.5}
                                value={gradeInputs[qId]?.marks ?? 0}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || 0;
                                  setGradeInputs((prev) => ({
                                    ...prev,
                                    [qId]: {
                                      ...prev[qId],
                                      marks: Math.min(maxMarks, Math.max(0, val)),
                                      feedback: prev[qId]?.feedback || '',
                                    },
                                  }));
                                }}
                                className="w-20 px-2 py-1 border border-slate-300 rounded text-xs font-semibold text-slate-800"
                              />
                              <span className="text-[11px] text-slate-400">/ {maxMarks} max</span>
                            </div>

                            <div>
                              <input
                                type="text"
                                placeholder="Feedback for this question..."
                                value={gradeInputs[qId]?.feedback ?? ''}
                                onChange={(e) => {
                                  const text = e.target.value;
                                  setGradeInputs((prev) => ({
                                    ...prev,
                                    [qId]: {
                                      marks: prev[qId]?.marks ?? 0,
                                      feedback: text,
                                    },
                                  }));
                                }}
                                className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs text-slate-800"
                              />
                            </div>
                          </div>
                        ) : (
                          currentFeedback && (
                            <p className="text-[11px] text-slate-500 italic">
                              <span className="font-semibold text-slate-600">Feedback: </span>
                              {currentFeedback}
                            </p>
                          )
                        )}
                      </div>
                    );
                  });
                })()}

                {/* Overall Instructor Feedback (in Grading Mode) */}
                {isGradingMode && (
                  <Textarea
                    label="Overall Instructor Feedback Note"
                    rows={3}
                    placeholder="Add an overall qualitative review or guidance note for this student..."
                    value={overallFeedback}
                    onChange={(e) => setOverallFeedback(e.target.value)}
                  />
                )}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
