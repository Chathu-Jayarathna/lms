import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { extractApiList } from '../../utils/apiParsers';
import { Quiz, Course, PublicationStatus, AssessmentType } from '../../types/lms';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import {
  Award,
  ArrowLeft,
  Save,
  Send,
  Clock,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';

export const QuizEditorPage: React.FC = () => {
  const { courseId, quizId } = useParams<{ courseId?: string; quizId?: string }>();
  const isEditing = Boolean(quizId);
  const navigate = useNavigate();
  const { user } = useAuth();

  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(30);
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [passingPercentage, setPassingPercentage] = useState(70);
  const [assessmentType, setAssessmentType] = useState<AssessmentType>('TIMED_QUIZ');
  const [availableFrom, setAvailableFrom] = useState('');
  const [availableUntil, setAvailableUntil] = useState('');
  const [randomizeQuestions, setRandomizeQuestions] = useState(false);
  const [questionDrawCount, setQuestionDrawCount] = useState<string>('');
  const [resultsReleased, setResultsReleased] = useState(true);
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>('DRAFT');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courseId || '');

  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [isForbidden, setIsForbidden] = useState(false);

  // Fetch assigned courses for course dropdown
  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const res = await api.get<any>('/api/v1/instructor/courses');
        const list: Course[] = extractApiList<Course>(res, ['items', 'courses']);
        setCourses(list);
        if (!selectedCourseId && list.length > 0 && list[0]?.id) {
          setSelectedCourseId(list[0].id);
        }
      } catch {
        // fallback
      }
    };
    fetchCourses();
  }, [selectedCourseId]);

  // Fetch quiz details if editing
  useEffect(() => {
    if (!quizId) return;

    const fetchQuiz = async () => {
      setLoading(true);
      setError(null);
      setIsForbidden(false);

      try {
        const res = await api.get<any>(`/api/v1/quizzes/${quizId}`);
        const q: Quiz = res?.quiz || res?.data?.quiz || res?.data || res;

        // Authorization check
        const canManageQuiz =
          typeof (q as any).canManage === 'boolean'
            ? (q as any).canManage
            : !(q as any).course?.instructorId || (q as any).course.instructorId === user?.id;

        if (user && user.role === 'INSTRUCTOR' && !canManageQuiz) {
          setIsForbidden(true);
          setError('You are not authorized to edit this quiz.');
          return;
        }

        setTitle(q.title || '');
        setInstructions(q.instructions || '');
        setTimeLimitMinutes(q.timeLimitMinutes || 30);
        setMaxAttempts(q.maxAttempts || 3);
        setPassingPercentage(q.passingPercentage ?? 70);
        setAssessmentType(q.assessmentType || 'TIMED_QUIZ');
        setAvailableFrom(q.availableFrom ? String(q.availableFrom).slice(0, 16) : '');
        setAvailableUntil(q.availableUntil ? String(q.availableUntil).slice(0, 16) : '');
        setRandomizeQuestions(Boolean(q.randomizeQuestions));
        setQuestionDrawCount(q.questionDrawCount ? String(q.questionDrawCount) : '');
        setResultsReleased(q.resultsReleased ?? true);
        setPublicationStatus(q.publicationStatus || 'DRAFT');
        setSelectedCourseId(q.courseId || '');
      } catch (err: any) {
        if (err?.statusCode === 403 || err?.message?.toLowerCase().includes('permission') || err?.message?.toLowerCase().includes('forbidden')) {
          setIsForbidden(true);
          setError('Authorization Failure: You do not have permission to edit this quiz.');
        } else {
          setError(err instanceof Error ? err.message : 'Could not fetch quiz details.');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchQuiz();
  }, [quizId, user]);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!title.trim()) {
      errs.title = 'Quiz title is required.';
    } else if (title.trim().length < 3) {
      errs.title = 'Quiz title must be at least 3 characters.';
    }

    if (!selectedCourseId) {
      errs.courseId = 'Please select a course for this quiz.';
    }

    if (timeLimitMinutes < 1 || timeLimitMinutes > 300) {
      errs.timeLimit = 'Time limit must be between 1 and 300 minutes.';
    }

    if (maxAttempts < 1 || maxAttempts > 20) {
      errs.maxAttempts = 'Max attempts must be between 1 and 20.';
    }

    setValidationErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (targetStatus?: PublicationStatus) => {
    if (!validate()) return;

    setSubmitting(true);
    setError(null);

    const finalStatus = targetStatus || publicationStatus;
    const payload = {
      title: title.trim(),
      instructions: instructions.trim() || undefined,
      timeLimitMinutes: Number(timeLimitMinutes),
      maxAttempts: Number(maxAttempts),
      passingPercentage: Number(passingPercentage) || 70,
      assessmentType,
      availableFrom: availableFrom ? new Date(availableFrom).toISOString() : null,
      availableUntil: availableUntil ? new Date(availableUntil).toISOString() : null,
      randomizeQuestions,
      questionDrawCount: questionDrawCount.trim() ? parseInt(questionDrawCount, 10) : null,
      resultsReleased,
      publicationStatus: finalStatus,
    };

    try {
      if (isEditing) {
        await api.patch(`/api/v1/quizzes/${quizId}`, payload);
        navigate(`/instructor/courses/${selectedCourseId}/quizzes`);
      } else {
        const res = await api.post<any>(`/api/v1/courses/${selectedCourseId}/quizzes`, payload);
        const createdQuiz = res?.quiz || res?.data?.quiz || res?.data || res;
        const newId = createdQuiz?.id;
        if (newId) {
          navigate(`/instructor/quizzes/${newId}/questions`);
        } else {
          navigate(`/instructor/courses/${selectedCourseId}/quizzes`);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading quiz editor..." className="py-24" />;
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
              <h2 className="text-xl font-bold text-rose-950">Quiz Authorization Guard</h2>
              <p className="text-xs sm:text-sm text-rose-700 mt-2 max-w-md mx-auto leading-relaxed">
                You do not have permission to modify this assessment. Instructors may only edit assessments belonging to their assigned courses.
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

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Back Button */}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            if (selectedCourseId) {
              navigate(`/instructor/courses/${selectedCourseId}/quizzes`);
            } else {
              navigate('/instructor/courses');
            }
          }}
          className="gap-2 text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Quizzes
        </Button>

        <span className="text-xs text-slate-400 font-mono">
          {isEditing ? `Editing Quiz: ${quizId}` : 'New Assessment Setup'}
        </span>
      </div>

      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-bold text-slate-900">
                {isEditing ? 'Configure Assessment Settings' : 'Create New Assessment / Quiz'}
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Set time limits, allowed attempts, pre-quiz instructions, and publication status.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-5">
          {error && (
            <Alert variant="danger" title="Error">
              {error}
            </Alert>
          )}

          {/* Course Selection */}
          <Select
            label="Associated Course"
            required
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            disabled={isEditing || Boolean(courseId)}
            error={validationErrors.courseId}
            options={[
              { value: '', label: '-- Select Course --' },
              ...courses.map((c) => ({ value: c.id, label: c.title })),
            ]}
          />

          {/* Quiz Title */}
          <Input
            type="text"
            label="Quiz Title"
            required
            placeholder="e.g. Email Etiquette & Professional Standards Check"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (validationErrors.title) setValidationErrors((prev) => ({ ...prev, title: '' }));
            }}
            error={validationErrors.title}
            disabled={submitting}
          />

          {/* Instructions */}
          <Textarea
            label="Instructions for Students (Optional)"
            rows={3}
            placeholder="Explain the assessment purpose, rules, and passing threshold (e.g., 70% required)..."
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            disabled={submitting}
          />

          {/* Assessment Parameters Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Assessment Mode"
              value={assessmentType}
              onChange={(e) => setAssessmentType(e.target.value as AssessmentType)}
              disabled={submitting}
              options={[
                { value: 'TIMED_QUIZ', label: 'Timed Quiz' },
                { value: 'EXAMINATION', label: 'Formal Examination' },
                { value: 'PRACTICE', label: 'Practice Assessment' },
              ]}
            />

            <Input
              type="number"
              label="Passing Score (%)"
              min={1}
              max={100}
              value={passingPercentage}
              onChange={(e) => setPassingPercentage(parseInt(e.target.value, 10) || 70)}
              disabled={submitting}
            />

            <Input
              type="number"
              label="Random Question Draw (Optional)"
              min={1}
              max={200}
              placeholder="All questions"
              value={questionDrawCount}
              onChange={(e) => setQuestionDrawCount(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              type="datetime-local"
              label="Available From (Optional)"
              value={availableFrom}
              onChange={(e) => setAvailableFrom(e.target.value)}
              disabled={submitting}
            />

            <Input
              type="datetime-local"
              label="Available Until / Deadline (Optional)"
              value={availableUntil}
              onChange={(e) => setAvailableUntil(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={randomizeQuestions}
                onChange={(e) => setRandomizeQuestions(e.target.checked)}
                disabled={submitting}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              Randomize question order per student attempt
            </label>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={resultsReleased}
                onChange={(e) => setResultsReleased(e.target.checked)}
                disabled={submitting}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              Release objective grades immediately (uncheck for trainer review)
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Time Limit (Minutes) <span className="text-rose-500">*</span>
              </label>
              <Input
                type="number"
                min={1}
                max={300}
                value={timeLimitMinutes}
                onChange={(e) => setTimeLimitMinutes(parseInt(e.target.value, 10) || 30)}
                error={validationErrors.timeLimit}
                disabled={submitting}
              />
              <p className="text-[11px] text-slate-400">
                Submissions automatically lock when time expires.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                Max Allowed Attempts <span className="text-rose-500">*</span>
              </label>
              <Input
                type="number"
                min={1}
                max={20}
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(parseInt(e.target.value, 10) || 3)}
                error={validationErrors.maxAttempts}
                disabled={submitting}
              />
              <p className="text-[11px] text-slate-400">
                Number of retry opportunities granted to each student.
              </p>
            </div>
          </div>

          {/* Publication State */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-700">
              Publication Status
            </label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { status: 'DRAFT', label: 'Draft', desc: 'Hidden while authoring questions' },
                { status: 'PUBLISHED', label: 'Published', desc: 'Active for student attempts' },
                { status: 'ARCHIVED', label: 'Archived', desc: 'Closed to new attempts' },
              ].map(({ status, label, desc }) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setPublicationStatus(status as PublicationStatus)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    publicationStatus === status
                      ? 'border-purple-500 bg-purple-50/50 ring-2 ring-purple-500/20'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">{label}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">{desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (selectedCourseId) {
                  navigate(`/instructor/courses/${selectedCourseId}/quizzes`);
                } else {
                  navigate('/instructor/courses');
                }
              }}
              disabled={submitting}
            >
              Cancel
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSubmit('DRAFT')}
                disabled={submitting}
                className="gap-1.5"
              >
                <Save className="w-4 h-4 text-slate-500" />
                {submitting ? 'Saving...' : 'Save as Draft'}
              </Button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => handleSubmit('PUBLISHED')}
                disabled={submitting}
                className="gap-1.5 bg-purple-600 hover:bg-purple-500 text-white border-none shadow-sm"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Publishing...' : isEditing ? 'Save Changes' : 'Create & Author Questions'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
