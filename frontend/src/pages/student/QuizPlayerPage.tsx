import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { Quiz, Question } from '../../types/lms';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { Modal } from '../../components/ui/Modal';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { Textarea } from '../../components/ui/Textarea';
import {
  Award,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Send,
  HelpCircle,
  Save,
} from 'lucide-react';

export const QuizPlayerPage: React.FC = () => {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();

  // Mode: 'INSTRUCTIONS' | 'IN_PROGRESS'
  const [mode, setMode] = useState<'INSTRUCTIONS' | 'IN_PROGRESS'>('INSTRUCTIONS');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Quiz & attempt state
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [attemptNumber, setAttemptNumber] = useState<number>(1);
  const [remainingAttempts, setRemainingAttempts] = useState<number>(1);

  // Questions and selected answers (map of questionId -> selectedOptionId)
  const [questions, setQuestions] = useState<Question[]>([]);
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});

  // Timer & autosave state
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<string | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const autosaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hasUserInteractedRef = useRef(false);

  // Submit confirmation modal
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);

  // Fetch initial quiz data
  const fetchQuizInfo = useCallback(async () => {
    if (!quizId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<any>(`/api/v1/quizzes/${quizId}`);
      const quizData: Quiz = res?.quiz || res?.data || res;
      setQuiz(quizData);
      if (typeof (quizData as any).remainingAttempts === 'number') {
        setRemainingAttempts((quizData as any).remainingAttempts);
      } else if (typeof quizData.maxAttempts === 'number') {
        setRemainingAttempts(quizData.maxAttempts);
      }

      if (quizData.questions && quizData.questions.length > 0) {
        setQuestions(quizData.questions);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load quiz instructions.');
    } finally {
      setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    fetchQuizInfo();
  }, [fetchQuizInfo]);

  // Start or resume attempt
  const handleStartAttempt = async () => {
    if (!quizId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.post<any>(`/api/v1/quizzes/${quizId}/attempts`);
      const payload = res?.data || res;

      const newAttemptId = payload?.attempt?.id;
      const attemptNum = payload?.attempt?.attemptNumber || 1;
      const remaining = payload?.attempt?.remainingAttempts ?? 0;
      const loadedQuiz = payload?.quiz || quiz;
      const loadedQuestions: Question[] = payload?.questions || loadedQuiz?.questions || [];

      setAttemptId(newAttemptId);
      setAttemptNumber(attemptNum);
      setRemainingAttempts(remaining);
      setQuestions(loadedQuestions);
      setQuiz(loadedQuiz);

      // Restore existing answers if any
      if (payload?.attempt?.answers) {
        setAnswers(payload.attempt.answers);
      }

      // Initialize countdown timer with server-authoritative remaining time
      if (payload?.attempt?.remainingTimeSeconds !== undefined) {
        setTimeLeftSeconds(payload.attempt.remainingTimeSeconds);
      } else if (loadedQuiz?.timeLimitMinutes && loadedQuiz.timeLimitMinutes > 0) {
        setTimeLeftSeconds(loadedQuiz.timeLimitMinutes * 60);
      }

      setMode('IN_PROGRESS');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not start quiz attempt.');
    } finally {
      setLoading(false);
    }
  };

  // Timer countdown
  useEffect(() => {
    if (mode === 'IN_PROGRESS' && timeLeftSeconds !== null) {
      if (timeLeftSeconds <= 0) {
        // Auto-submit when time expires
        handleSubmitAttempt(true);
        return;
      }

      timerRef.current = setTimeout(() => {
        setTimeLeftSeconds((prev) => (prev !== null ? prev - 1 : null));
      }, 1000);

      return () => {
        if (timerRef.current) clearTimeout(timerRef.current);
      };
    }
  }, [mode, timeLeftSeconds]);

  // Debounced autosave when answers change during an active attempt
  useEffect(() => {
    if (mode !== 'IN_PROGRESS' || !attemptId || !hasUserInteractedRef.current) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);

    autosaveTimerRef.current = setTimeout(async () => {
      const answersPayload = Object.entries(answers)
        .filter(([_, optVal]) => optVal !== undefined && optVal !== null && optVal !== '' && !(Array.isArray(optVal) && optVal.length === 0))
        .map(([qId, optVal]) => ({
          questionId: qId,
          submittedAnswer: optVal,
        }));
      if (answersPayload.length === 0) return;

      try {
        await api.put(`/api/v1/attempts/${attemptId}/answers`, { answers: answersPayload });
        setAutosaveStatus('Autosaved');
      } catch {
        // Ignore silent background autosave errors
      }
    }, 1500);

    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [answers, attemptId, mode]);

  // Handle option selection for single, true/false, multiple choice, or multiple select
  const handleSelectOption = (questionId: string, optionValue: string, isMultiple = false) => {
    hasUserInteractedRef.current = true;
    setAutosaveStatus(null);
    setAnswers((prev) => {
      if (isMultiple) {
        const currentList: string[] = Array.isArray(prev[questionId])
          ? prev[questionId]
          : prev[questionId]
          ? [String(prev[questionId])]
          : [];
        const nextList = currentList.includes(optionValue)
          ? currentList.filter((item) => item !== optionValue)
          : [...currentList, optionValue];
        return {
          ...prev,
          [questionId]: nextList,
        };
      }
      return {
        ...prev,
        [questionId]: optionValue,
      };
    });
  };

  const handleTextAnswerChange = (questionId: string, text: string) => {
    hasUserInteractedRef.current = true;
    setAutosaveStatus(null);
    setAnswers((prev) => ({
      ...prev,
      [questionId]: text,
    }));
  };

  // Save in-progress draft answers
  const handleSaveDraft = async () => {
    if (!attemptId) return;
    setSavingDraft(true);
    setFeedbackMsg(null);
    try {
      const answersPayload = Object.entries(answers)
        .filter(([_, optVal]) => optVal !== undefined && optVal !== null && optVal !== '' && !(Array.isArray(optVal) && optVal.length === 0))
        .map(([qId, optVal]) => ({
          questionId: qId,
          selectedOptionId: Array.isArray(optVal) ? optVal.join(', ') : String(optVal),
          submittedAnswer: optVal,
        }));

      await api.put(`/api/v1/attempts/${attemptId}/answers`, {
        answers: answersPayload,
      });

      setFeedbackMsg('Draft answers saved successfully.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save draft answers.');
    } finally {
      setSavingDraft(false);
    }
  };

  // Submit attempt for auto-grading
  const handleSubmitAttempt = async (isAutoSubmit = false) => {
    if (!attemptId) return;
    setSubmitting(true);
    setIsSubmitModalOpen(false);
    setError(null);
    try {
      const answersPayload = Object.entries(answers)
        .filter(([_, optVal]) => optVal !== undefined && optVal !== null && optVal !== '' && !(Array.isArray(optVal) && optVal.length === 0))
        .map(([qId, optVal]) => ({
          questionId: qId,
          selectedOptionId: Array.isArray(optVal) ? optVal.join(', ') : String(optVal),
          submittedAnswer: optVal,
        }));

      const res = await api.post<any>(`/api/v1/attempts/${attemptId}/submit`, {
        answers: answersPayload,
      });

      const result = res?.data || res;
      const targetAttemptId = result?.attemptId || attemptId;

      navigate(`/student/quizzes/${quizId}/results/${targetAttemptId}`, {
        state: { isAutoSubmit, result },
        replace: true,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit quiz attempt.');
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading quiz assessment data..." className="py-24" />;
  }

  if (error && !quiz) {
    return (
      <div className="space-y-4">
        <Button
          variant="ghost"
          size="sm"
          icon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate('/student/courses')}
        >
          Return to Courses
        </Button>
        <Alert variant="danger">{error}</Alert>
      </div>
    );
  }

  const activeQuestion = questions[activeQuestionIndex];
  const answeredCount = Object.keys(answers).length;
  const totalQuestions = questions.length;

  // Format timer
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // =========================================================================
  // Screen 1: Instructions & Pre-Attempt State
  // =========================================================================
  if (mode === 'INSTRUCTIONS') {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <Button
          variant="ghost"
          size="sm"
          icon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate(-1)}
        >
          Back
        </Button>

        {error && (
          <Alert variant="danger" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        <Card className="border-slate-200">
          <CardHeader className="text-center pb-2">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-3">
              <Award className="w-6 h-6" />
            </div>
            <Badge variant="info" size="sm" className="mx-auto mb-2">
              Course Knowledge Check
            </Badge>
            <CardTitle className="text-2xl font-extrabold text-slate-900">
              {quiz?.title || 'Knowledge Assessment'}
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm text-slate-600 mt-2 max-w-xl mx-auto">
              {quiz?.instructions ||
                'Answer all objective assessment questions. Automatic grading will evaluate your comprehension immediately upon submission.'}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6 pt-4">
            {/* Assessment Rules Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-100 text-center">
              <div>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Time Limit
                </span>
                <p className="text-base font-bold text-slate-800 mt-0.5 flex items-center justify-center gap-1.5">
                  <Clock className="w-4 h-4 text-sky-600" />
                  {quiz?.timeLimitMinutes && quiz.timeLimitMinutes > 0
                    ? `${quiz.timeLimitMinutes} Minutes`
                    : 'Untimed'}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Total Questions
                </span>
                <p className="text-base font-bold text-slate-800 mt-0.5 flex items-center justify-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-indigo-600" />
                  {questions.length > 0 ? `${questions.length} Questions` : 'Objective'}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Allowed Attempts
                </span>
                <p className="text-base font-bold text-slate-800 mt-0.5 flex items-center justify-center gap-1.5">
                  <Award className="w-4 h-4 text-emerald-600" />
                  {quiz?.maxAttempts ? `${quiz.maxAttempts} (Remaining: ${remainingAttempts})` : 'Unlimited'}
                </p>
              </div>
            </div>

            {/* Test rules callout */}
            <div className="p-4 rounded-xl bg-sky-50 border border-sky-100 text-xs text-sky-900 space-y-1.5">
              <p className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-sky-600" />
                Assessment Instructions & Guidelines:
              </p>
              <ul className="list-disc list-inside space-y-1 pl-2 text-sky-800">
                <li>You can navigate between questions and save draft responses at any point.</li>
                <li>Your answers are automatically graded against verified course criteria.</li>
                <li>Once submitted, detailed question explanations and scorecards will be presented.</li>
              </ul>
            </div>
            {Boolean(quiz?.maxAttempts && remainingAttempts <= 0) && (
              <Alert variant="warning" title="Attempt Limit Reached">
                You have used all {quiz?.maxAttempts} allowed attempts for this assessment. You can review your past scorecards in Attempt History.
              </Alert>
            )}
          </CardContent>

          <CardFooter className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/60 border-t border-slate-100 pt-4">
            <Button
              variant="outline"
              size="md"
              onClick={() => navigate(`/student/quizzes/${quizId}/results/history`)}
            >
              View Attempt History
            </Button>

            <Button
              variant="primary"
              size="md"
              icon={<Award className="w-4 h-4" />}
              disabled={Boolean(quiz?.maxAttempts && remainingAttempts <= 0)}
              onClick={handleStartAttempt}
            >
              {quiz?.maxAttempts && remainingAttempts <= 0 ? 'No Attempts Remaining' : 'Start Assessment Now'}
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  // =========================================================================
  // Screen 2: In-Progress Assessment Player
  // =========================================================================
  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Top Banner: Quiz Title, Timer & Save Draft */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4 shadow-xs sticky top-20 z-20">
        <div>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Attempt #{attemptNumber} • {quiz?.title}
          </span>
          <p className="text-xs font-semibold text-slate-700 mt-0.5">
            Question {activeQuestionIndex + 1} of {totalQuestions} ({answeredCount} answered)
          </p>
        </div>

        <div className="flex items-center gap-3">
          {timeLeftSeconds !== null && (
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-bold ${
                timeLeftSeconds < 120
                  ? 'bg-rose-50 border-rose-200 text-rose-700 animate-pulse'
                  : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{formatTime(timeLeftSeconds)}</span>
            </div>
          )}

          <Button
            variant="outline"
            size="xs"
            icon={<Save className="w-3.5 h-3.5 text-slate-500" />}
            isLoading={savingDraft}
            onClick={handleSaveDraft}
          >
            {autosaveStatus === 'Autosaved' ? 'Autosaved' : 'Save Draft'}
          </Button>

          <Button
            variant="primary"
            size="xs"
            icon={<Send className="w-3.5 h-3.5" />}
            onClick={() => setIsSubmitModalOpen(true)}
          >
            Submit Quiz
          </Button>
        </div>
      </div>

      {feedbackMsg && (
        <Alert variant="success" onClose={() => setFeedbackMsg(null)}>
          {feedbackMsg}
        </Alert>
      )}

      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Question Index Pills Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2 shadow-xs">
        {questions.map((q, idx) => {
          const isAnswered = Boolean(answers[q.id]);
          const isActive = idx === activeQuestionIndex;

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setActiveQuestionIndex(idx)}
              className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors duration-150 flex items-center justify-center ${
                isActive
                  ? 'bg-sky-600 text-white shadow-xs ring-2 ring-sky-300'
                  : isAnswered
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                  : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
              aria-label={`Jump to question ${idx + 1}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Active Question Content Card */}
      {activeQuestion ? (
        <Card className="border-slate-200">
          <CardHeader className="pb-4 border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-100">
                Question {activeQuestionIndex + 1}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                {activeQuestion.marks} Marks
              </span>
            </div>

            <CardTitle className="text-base sm:text-lg font-bold text-slate-900 mt-3 leading-relaxed">
              {activeQuestion.questionText || (activeQuestion as any).text}
            </CardTitle>
          </CardHeader>

          <CardContent className="pt-6 space-y-4">
            {activeQuestion.questionType === 'SHORT_ANSWER' ||
            activeQuestion.questionType === 'LONG_ANSWER' ? (
              <Textarea
                id={`text-answer-${activeQuestion.id}`}
                label={
                  activeQuestion.questionType === 'LONG_ANSWER'
                    ? 'Long-Form Written Response'
                    : 'Short Written Answer'
                }
                rows={activeQuestion.questionType === 'LONG_ANSWER' ? 7 : 3}
                placeholder="Enter your written response here..."
                value={answers[activeQuestion.id] || ''}
                onChange={(e) => handleTextAnswerChange(activeQuestion.id, e.target.value)}
              />
            ) : activeQuestion.options && activeQuestion.options.length > 0 ? (
              <div
                className="space-y-2.5"
                role={
                  activeQuestion.questionType === 'MULTIPLE_CHOICE' ||
                  activeQuestion.questionType === 'MULTIPLE_SELECT'
                    ? 'group'
                    : 'radiogroup'
                }
                aria-label="Question options"
              >
                {(activeQuestion.questionType === 'MULTIPLE_CHOICE' ||
                  activeQuestion.questionType === 'MULTIPLE_SELECT') && (
                  <p className="text-xs text-sky-800 font-medium bg-sky-50 px-3 py-1.5 rounded-lg border border-sky-100 mb-2">
                    Multiple Select: Select all options that apply.
                  </p>
                )}
                {activeQuestion.options.map((option: any, optIdx: number) => {
                  const optText = typeof option === 'object' ? option.text : String(option);
                  const optVal = typeof option === 'object' ? option.text || option.id : String(option);
                  const isMultiple =
                    activeQuestion.questionType === 'MULTIPLE_CHOICE' ||
                    activeQuestion.questionType === 'MULTIPLE_SELECT';
                  const currentAns = answers[activeQuestion.id];
                  const isSelected = isMultiple
                    ? Array.isArray(currentAns) && currentAns.includes(optVal)
                    : currentAns === optVal;

                  return (
                    <label
                      key={typeof option === 'object' ? option.id || optIdx : optIdx}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors duration-150 ${
                        isSelected
                          ? 'border-sky-500 bg-sky-50/60 text-sky-950 font-semibold ring-1 ring-sky-400'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <input
                        type={isMultiple ? 'checkbox' : 'radio'}
                        name={`question-${activeQuestion.id}`}
                        value={optVal}
                        checked={isSelected}
                        onChange={() => handleSelectOption(activeQuestion.id, optVal, isMultiple)}
                        className={`mt-1 h-4 w-4 text-sky-600 border-slate-300 focus:ring-sky-500 shrink-0 ${
                          isMultiple ? 'rounded' : ''
                        }`}
                      />
                      <span className="text-xs sm:text-sm leading-relaxed">{optText}</span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">
                No interactive options configured for this question item.
              </p>
            )}
          </CardContent>

          <CardFooter className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 pt-4">
            <Button
              variant="outline"
              size="sm"
              icon={<ChevronLeft className="w-4 h-4" />}
              disabled={activeQuestionIndex === 0}
              onClick={() => setActiveQuestionIndex((prev) => Math.max(0, prev - 1))}
            >
              Previous Question
            </Button>

            {activeQuestionIndex < totalQuestions - 1 ? (
              <Button
                variant="primary"
                size="sm"
                icon={<ChevronRight className="w-4 h-4" />}
                onClick={() =>
                  setActiveQuestionIndex((prev) => Math.min(totalQuestions - 1, prev + 1))
                }
              >
                Next Question
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                icon={<Send className="w-4 h-4" />}
                onClick={() => setIsSubmitModalOpen(true)}
              >
                Review & Submit
              </Button>
            )}
          </CardFooter>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-12 text-center text-xs text-slate-500">
            No questions available for this assessment.
          </CardContent>
        </Card>
      )}

      {/* Submit Confirmation Modal */}
      <Modal
        isOpen={isSubmitModalOpen}
        onClose={() => setIsSubmitModalOpen(false)}
        title="Submit Assessment for Auto-Grading"
        description="Verify your answers before completing your attempt."
        size="md"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total Questions:</span>
              <strong className="text-slate-900">{totalQuestions}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Answered Questions:</span>
              <strong className="text-emerald-700">{answeredCount}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Unanswered Questions:</span>
              <strong className={totalQuestions - answeredCount > 0 ? 'text-amber-600' : 'text-slate-500'}>
                {totalQuestions - answeredCount}
              </strong>
            </div>
          </div>

          {totalQuestions - answeredCount > 0 && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                You have {totalQuestions - answeredCount} unanswered question(s). Unanswered questions will receive 0 marks.
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsSubmitModalOpen(false)}
              disabled={submitting}
            >
              Continue Working
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={submitting}
              onClick={() => handleSubmitAttempt(false)}
            >
              Confirm Submission
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
