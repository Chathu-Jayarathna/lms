import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { api } from '../../services/api';
import { QuizAttempt, Quiz } from '../../types/lms';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/Table';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import {
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  ArrowRight,
  BookOpen,
  ArrowLeft,
} from 'lucide-react';

export const QuizResultPage: React.FC = () => {
  const { quizId, attemptId } = useParams<{ quizId: string; attemptId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [history, setHistory] = useState<QuizAttempt[]>([]);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchResults = useCallback(async () => {
    if (!quizId) return;
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch quiz info
      const quizRes = await api.get<any>(`/api/v1/quizzes/${quizId}`);
      const quizData: Quiz = quizRes?.quiz || quizRes?.data || quizRes;
      setQuiz(quizData);

      // 2. Fetch past attempts history
      const historyRes = await api.get<any>(`/api/v1/quizzes/${quizId}/attempts`);
      const attemptsList: QuizAttempt[] = Array.isArray(historyRes)
        ? historyRes
        : historyRes?.attempts || historyRes?.data || [];
      setHistory(attemptsList);

      // 3. Find target attempt
      if (attemptId && attemptId !== 'history') {
        const found = attemptsList.find((a) => a.id === attemptId);
        if (found) {
          setAttempt(found);
        } else {
          try {
            const singleRes = await api.get<any>(`/api/v1/attempts/${attemptId}`);
            setAttempt(singleRes?.attempt || singleRes?.data || singleRes);
          } catch {
            // fallback to first attempt
            if (attemptsList.length > 0) setAttempt(attemptsList[0] || null);
          }
        }
      } else if (attemptsList.length > 0) {
        setAttempt(attemptsList[0] || null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load assessment results.');
    } finally {
      setLoading(false);
    }
  }, [quizId, attemptId]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading scorecard & assessment feedback..." className="py-24" />;
  }

  const isAutoSubmit = (location.state as any)?.isAutoSubmit;
  const isResultsReleased = attempt
    ? attempt.resultsReleased !== false &&
      attempt.percentage !== null &&
      attempt.percentage !== undefined
    : true;
  const passingThreshold = quiz?.passingPercentage ?? 70;
  const isPassed =
    attempt && isResultsReleased && attempt.percentage !== null && attempt.percentage !== undefined
      ? attempt.percentage >= passingThreshold
      : false;
  const remainingAttempts = quiz?.maxAttempts ? Math.max(0, quiz.maxAttempts - history.length) : 99;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Back button */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          icon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => {
            if (quiz?.courseId) {
              navigate(`/student/learn/${quiz.courseId}`);
            } else {
              navigate('/student/my-courses');
            }
          }}
        >
          Return to Course Hub
        </Button>
      </div>

      {isAutoSubmit && (
        <Alert variant="warning">
          Your time limit expired. The assessment was automatically finalized and evaluated.
        </Alert>
      )}

      {error && <Alert variant="danger">{error}</Alert>}

      {/* Main Scorecard Banner */}
      {attempt ? (
        <div
          className={`rounded-2xl p-6 sm:p-10 text-white shadow-lg ${
            isPassed
              ? 'bg-gradient-to-br from-emerald-800 via-teal-900 to-slate-900'
              : 'bg-gradient-to-br from-slate-900 via-rose-950 to-slate-900'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Badge
                  variant={!isResultsReleased ? 'warning' : isPassed ? 'success' : 'danger'}
                  size="sm"
                  className={
                    !isResultsReleased
                      ? 'bg-amber-500/30 text-amber-200 border-amber-400/30'
                      : isPassed
                      ? 'bg-emerald-500/30 text-emerald-200 border-emerald-400/30'
                      : 'bg-rose-500/30 text-rose-200 border-rose-400/30'
                  }
                >
                  {!isResultsReleased
                    ? 'Awaiting Trainer Review / Release'
                    : isPassed
                    ? 'Assessment Passed'
                    : 'Needs Review'}
                </Badge>
                <span className="text-xs text-slate-300">
                  Attempt #{attempt.attemptNumber}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {quiz?.title || 'Assessment Scorecard'}
              </h1>

              <p className="text-xs sm:text-sm text-slate-300">
                {!isResultsReleased
                  ? 'Your responses are recorded safely. Scores and feedback will unlock once released by your trainer.'
                  : `Passing threshold: ${passingThreshold}% • Server-verified assessment evaluation.`}
              </p>
            </div>

            {/* Score Ring / Pill */}
            <div className="sm:text-right shrink-0">
              {isResultsReleased && attempt.percentage !== null && attempt.percentage !== undefined ? (
                <>
                  <span className="text-4xl sm:text-5xl font-black tracking-tight text-white block">
                    {attempt.percentage}%
                  </span>
                  <span className="text-xs text-slate-300 font-semibold block mt-1">
                    {attempt.score} of {attempt.maxScore} Total Marks
                  </span>
                </>
              ) : (
                <span className="text-lg font-bold text-amber-200 block">
                  Pending Release
                </span>
              )}
            </div>
          </div>

          {/* Action CTAs */}
          <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-300">
              Remaining Attempts: <strong>{remainingAttempts}</strong>
            </span>

            <div className="flex items-center gap-2">
              {remainingAttempts > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-white/10 text-white border-white/20 hover:bg-white/20"
                  icon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => navigate(`/student/quizzes/${quizId}`)}
                >
                  Retake Assessment
                </Button>
              )}

              {quiz?.courseId && (
                <Button
                  variant="primary"
                  size="sm"
                  icon={<ArrowRight className="w-3.5 h-3.5" />}
                  onClick={() => navigate(`/student/learn/${quiz.courseId}`)}
                >
                  Continue Learning
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center text-xs text-slate-500">
            No evaluated quiz attempt found.
          </CardContent>
        </Card>
      )}

      {/* Question Feedback Breakdown if available */}
      {(() => {
        const anyAttempt = attempt as any;
        const breakdownList =
          anyAttempt?.results && anyAttempt.results.length > 0
            ? anyAttempt.results
            : Array.isArray(anyAttempt?.answers) && anyAttempt.answers.length > 0
            ? anyAttempt.answers.map((ans: any) => ({
                questionId: ans.questionId,
                questionText: ans.question?.questionText || 'Assessment Question',
                selectedOptionId: ans.submittedAnswer,
                submittedAnswer: ans.submittedAnswer,
                marksAwarded: ans.awardedMarks || 0,
                isCorrect: (ans.awardedMarks || 0) > 0,
                explanation: ans.feedback,
              }))
            : [];

        if (breakdownList.length === 0) return null;

        return (
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-sky-600" />
                Question Feedback & Answers Breakdown
              </CardTitle>
              <CardDescription>
                Review your responses alongside verified explanations and instructor feedback.
              </CardDescription>
            </CardHeader>

            <CardContent className="divide-y divide-slate-100">
              {breakdownList.map((resItem: any, qIdx: number) => {
                const answerDisplay = Array.isArray(resItem.selectedOptionId || resItem.submittedAnswer)
                  ? (resItem.selectedOptionId || resItem.submittedAnswer).join(', ')
                  : String(resItem.selectedOptionId ?? resItem.submittedAnswer ?? 'Unanswered');

                return (
                  <div key={resItem.questionId} className="py-4 space-y-2">
                    <div className="flex items-start justify-between gap-3 text-xs">
                      <div className="flex items-start gap-2.5">
                        <span className="font-bold text-slate-400 mt-0.5">Q{qIdx + 1}.</span>
                        <div>
                          <p className="font-semibold text-slate-900 text-sm">
                            {resItem.questionText}
                          </p>
                          <p className="text-slate-600 text-xs mt-1">
                            Your submitted answer:{' '}
                            <strong className="text-slate-800 font-mono">
                              {answerDisplay || 'Unanswered'}
                            </strong>
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-1.5">
                        {resItem.isCorrect ? (
                          <Badge variant="success" size="sm" className="flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            +{resItem.marksAwarded} Marks
                          </Badge>
                        ) : (
                          <Badge variant="danger" size="sm" className="flex items-center gap-1">
                            <XCircle className="w-3 h-3" />
                            0 Marks
                          </Badge>
                        )}
                      </div>
                    </div>

                    {resItem.explanation && (
                      <div className="ml-6 p-3 rounded-lg bg-sky-50 border border-sky-100 text-xs text-sky-900 leading-relaxed">
                        <strong>Explanation:</strong> {resItem.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        );
      })()}

      {/* Past Attempts History Table */}
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-600" />
            Attempt History
          </CardTitle>
          <CardDescription>
            Record of all submissions recorded for this assessment.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Attempt</TableHead>
                <TableHead>Score</TableHead>
                <TableHead>Percentage</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Completed Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-6 text-xs text-slate-400">
                    No attempt history recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                history.map((h) => {
                  const isCurrent = h.id === attempt?.id;
                  const hReleased =
                    h.resultsReleased !== false &&
                    h.percentage !== null &&
                    h.percentage !== undefined;
                  const passed =
                    hReleased && h.percentage !== null && h.percentage !== undefined
                      ? h.percentage >= passingThreshold
                      : false;

                  return (
                    <TableRow key={h.id} className={isCurrent ? 'bg-sky-50/50' : ''}>
                      <TableCell className="font-bold text-slate-900">
                        Attempt #{h.attemptNumber}
                        {isCurrent && (
                          <span className="ml-2 text-[10px] text-sky-700 font-semibold bg-sky-100 px-1.5 py-0.5 rounded">
                            Viewing
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        {hReleased && h.score !== null && h.score !== undefined ? `${h.score} / ${h.maxScore}` : 'Pending'}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-bold text-slate-800">
                        {hReleased && h.percentage !== null && h.percentage !== undefined ? `${h.percentage}%` : '—'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={!hReleased ? 'warning' : passed ? 'success' : 'danger'} size="sm">
                          {!hReleased ? 'Submitted' : passed ? 'Passed' : 'Failed'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {h.submittedAt
                          ? new Date(h.submittedAt).toLocaleDateString()
                          : new Date(h.startedAt).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
