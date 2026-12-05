import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { Quiz, Course } from '../../types/lms';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import {
  Award,
  ArrowLeft,
  PlusCircle,
  HelpCircle,
  Clock,
  RotateCcw,
  Edit,
  Trash2,
  Send,
  Archive,
  BarChart2,
  AlertTriangle,
} from 'lucide-react';
import {
  CompetencyMappingModal,
  CompetencyMappingTarget,
} from '../../components/competency/CompetencyMappingModal';

export const CourseQuizzesPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();

  const [course, setCourse] = useState<Course | null>(null);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Actions confirmation
  const [deleteTarget, setDeleteTarget] = useState<Quiz | null>(null);
  const [statusTarget, setStatusTarget] = useState<{ quiz: Quiz; action: 'PUBLISH' | 'ARCHIVE' } | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [mappingTarget, setMappingTarget] = useState<CompetencyMappingTarget | null>(null);

  const fetchQuizzes = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);

    try {
      // 1. Fetch course details
      const cRes = await api.get<any>(`/api/v1/courses/${courseId}`);
      const cData: Course = cRes?.course || cRes?.data?.course || cRes?.data || cRes;
      setCourse(cData);

      // 2. Fetch quizzes for course
      const qRes = await api.get<any>(`/api/v1/courses/${courseId}/quizzes`);
      const qList: Quiz[] = Array.isArray(qRes)
        ? qRes
        : qRes?.quizzes || qRes?.data?.quizzes || qRes?.data || [];
      setQuizzes(qList);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch course quizzes.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchQuizzes();
  }, [fetchQuizzes]);

  const handlePublishOrArchive = async () => {
    if (!statusTarget) return;
    setSubmittingAction(true);
    setError(null);
    setSuccessMsg(null);

    const { quiz, action } = statusTarget;
    try {
      if (action === 'PUBLISH') {
        await api.post(`/api/v1/quizzes/${quiz.id}/publish`);
        setSuccessMsg(`Quiz "${quiz.title}" has been published.`);
      } else {
        await api.post(`/api/v1/quizzes/${quiz.id}/archive`);
        setSuccessMsg(`Quiz "${quiz.title}" has been archived.`);
      }

      setStatusTarget(null);
      await fetchQuizzes();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : `Failed to ${action.toLowerCase()} quiz.`);
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleDeleteQuiz = async () => {
    if (!deleteTarget) return;
    setSubmittingAction(true);
    setError(null);
    try {
      await api.delete(`/api/v1/quizzes/${deleteTarget.id}`);
      setSuccessMsg(`Quiz "${deleteTarget.title}" deleted.`);
      setDeleteTarget(null);
      await fetchQuizzes();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete quiz.');
    } finally {
      setSubmittingAction(false);
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading course assessments..." className="py-24" />;
  }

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
              {course?.title || 'Course'}
            </span>
          </div>

          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Course Assessments & Quizzes</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Create objective quizzes, configure timer and attempt rules, manage questions, and review student grades.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => navigate(`/instructor/courses/${courseId}/quizzes/new`)}
          className="gap-2 self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          Create New Quiz
        </Button>
      </div>

      {successMsg && (
        <Alert variant="success" title="Success">
          {successMsg}
        </Alert>
      )}

      {error && (
        <Alert variant="danger" title="Error">
          {error}
        </Alert>
      )}

      {/* Quizzes List */}
      {quizzes.length === 0 ? (
        <EmptyState
          icon={<Award className="w-10 h-10 text-slate-400" />}
          title="No Quizzes Configured"
          description="Assessments allow automatic grading of vocational concepts. Create your first assessment for this course."
          actionLabel="Create First Quiz"
          onAction={() => navigate(`/instructor/courses/${courseId}/quizzes/new`)}
        />
      ) : (
        <div className="space-y-4">
          {quizzes.map((quiz) => {
            const qCount = quiz.totalQuestions ?? quiz.questions?.length ?? 0;

            return (
              <Card key={quiz.id} className="overflow-hidden hover:border-slate-300 transition-all">
                <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="space-y-2 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          quiz.publicationStatus === 'PUBLISHED'
                            ? 'success'
                            : quiz.publicationStatus === 'DRAFT'
                            ? 'warning'
                            : 'outline'
                        }
                        size="sm"
                      >
                        {quiz.publicationStatus}
                      </Badge>
                      <span className="text-xs text-slate-400 font-mono">
                        ID: {quiz.id.slice(0, 8)}...
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-slate-900">{quiz.title}</h2>

                    {quiz.instructions && (
                      <p className="text-xs text-slate-600 line-clamp-2">{quiz.instructions}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        <HelpCircle className="w-3.5 h-3.5 text-purple-600" />
                        {qCount} Questions
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {quiz.timeLimitMinutes} Minutes
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                        {quiz.maxAttempts} Max Attempts
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap lg:flex-col items-stretch justify-end gap-2 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="primary"
                        size="xs"
                        onClick={() => navigate(`/instructor/quizzes/${quiz.id}/questions`)}
                        className="gap-1.5 font-semibold"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        Manage Questions ({qCount})
                      </Button>

                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => navigate(`/instructor/quizzes/${quiz.id}/results`)}
                        className="gap-1 font-semibold text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                      >
                        <BarChart2 className="w-3.5 h-3.5" />
                        Student Results
                      </Button>
                    </div>

                    <div className="flex items-center gap-1.5 justify-end">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() =>
                          setMappingTarget({
                            label: `Assessment: ${quiz.title}`,
                            quizId: quiz.id,
                          })
                        }
                        className="text-sky-700 hover:bg-sky-50"
                        title="Map employability competencies"
                      >
                        <Award className="w-3.5 h-3.5" />
                        Skills
                      </Button>

                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => navigate(`/instructor/quizzes/${quiz.id}/edit`)}
                        title="Edit quiz settings"
                      >
                        <Edit className="w-3.5 h-3.5 text-slate-500" />
                        Settings
                      </Button>

                      {quiz.publicationStatus === 'DRAFT' && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setStatusTarget({ quiz, action: 'PUBLISH' })}
                          className="text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                          title="Publish quiz"
                        >
                          <Send className="w-3 h-3 mr-1" />
                          Publish
                        </Button>
                      )}

                      {quiz.publicationStatus !== 'ARCHIVED' && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setStatusTarget({ quiz, action: 'ARCHIVE' })}
                          className="text-slate-500 hover:bg-slate-100"
                          title="Archive quiz"
                        >
                          <Archive className="w-3 h-3 mr-1" />
                          Archive
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setDeleteTarget(quiz)}
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        title="Delete quiz"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Publish/Archive Modal */}
      {statusTarget && (
        <Modal
          isOpen={true}
          onClose={() => !submittingAction && setStatusTarget(null)}
          title={statusTarget.action === 'PUBLISH' ? 'Publish Quiz' : 'Archive Quiz'}
          size="sm"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStatusTarget(null)}
                disabled={submittingAction}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handlePublishOrArchive}
                disabled={submittingAction}
              >
                {submittingAction
                  ? 'Saving...'
                  : statusTarget.action === 'PUBLISH'
                  ? 'Confirm Publish'
                  : 'Confirm Archive'}
              </Button>
            </div>
          }
        >
          <p className="text-xs text-slate-600 py-2 leading-relaxed">
            {statusTarget.action === 'PUBLISH'
              ? `Publishing "${statusTarget.quiz.title}" will allow enrolled students to view and start assessment attempts.`
              : `Archiving "${statusTarget.quiz.title}" will close new attempts while retaining past submission history.`}
          </p>
        </Modal>
      )}

      {/* Delete Quiz Modal with Warning */}
      {deleteTarget && (
        <Modal
          isOpen={true}
          onClose={() => !submittingAction && setDeleteTarget(null)}
          title="Delete Quiz"
          size="md"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteTarget(null)}
                disabled={submittingAction}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleDeleteQuiz}
                disabled={submittingAction}
              >
                {submittingAction ? 'Deleting...' : 'Delete Quiz and Questions'}
              </Button>
            </div>
          }
        >
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3 my-2">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-bold text-rose-900">
                Warning: Assessment Deletion
              </p>
              <p className="text-xs text-rose-700 leading-relaxed">
                Deleting <strong>"{deleteTarget.title}"</strong> will permanently delete all associated questions, answers, and past student submission records.
              </p>
            </div>
          </div>
        </Modal>
      )}

      <CompetencyMappingModal
        target={mappingTarget}
        onClose={() => setMappingTarget(null)}
      />
    </div>
  );
};
