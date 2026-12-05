import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { extractApiList } from '../../utils/apiParsers';
import { Course, Quiz, AssignmentItem } from '../../types/lms';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  Award,
  PlusCircle,
  HelpCircle,
  Clock,
  RotateCcw,
  BarChart2,
  ClipboardList,
} from 'lucide-react';

export const InstructorAssessmentsPage: React.FC = () => {
  const navigate = useNavigate();

  const [courses, setCourses] = useState<Course[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAssessments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<any>('/api/v1/instructor/courses');
      const list: Course[] = extractApiList<Course>(res, ['items', 'courses']);
      setCourses(list);

      try {
        const assRes = await api.get<any>('/api/v1/instructor/assignments');
        const assList: AssignmentItem[] = assRes?.assignments || assRes?.data?.assignments || [];
        if (Array.isArray(assList)) {
          setAssignments(assList);
        }
      } catch {
        setAssignments([]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch assessments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssessments();
  }, [fetchAssessments]);

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading assessments & quizzes..." className="py-24" />;
  }

  // Aggregate quizzes from courses
  const allQuizzes: Array<{ quiz: Quiz; course: Course }> = [];
  courses.forEach((c) => {
    if (c.quizzes && c.quizzes.length > 0) {
      c.quizzes.forEach((q) => {
        allQuizzes.push({ quiz: q, course: c });
      });
    }
  });

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Assessments & Quizzes</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Portfolio overview of all quizzes, question banks, and student submission performance.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => navigate('/instructor/quizzes/new')}
          className="gap-2 self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          Create New Quiz
        </Button>
      </div>

      {error && (
        <Alert variant="danger" title="Error">
          {error}
        </Alert>
      )}

      {/* Quizzes List */}
      {allQuizzes.length === 0 ? (
        <EmptyState
          icon={<Award className="w-10 h-10 text-slate-400" />}
          title="No Quizzes Available"
          description="Create objective quizzes to evaluate student competencies across your assigned courses."
          actionLabel="Create Quiz"
          onAction={() => navigate('/instructor/quizzes/new')}
        />
      ) : (
        <div className="space-y-4">
          {allQuizzes.map(({ quiz, course }) => (
            <Card key={quiz.id} className="overflow-hidden hover:border-slate-300 transition-all">
              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5 max-w-2xl">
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
                    <span className="text-xs text-slate-500 font-medium">
                      Course: <strong className="text-slate-800">{course.title}</strong>
                    </span>
                  </div>

                  <h2 className="text-base font-bold text-slate-900">{quiz.title}</h2>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                    <span className="flex items-center gap-1 font-semibold text-slate-700">
                      <HelpCircle className="w-3.5 h-3.5 text-purple-600" />
                      {quiz.totalQuestions ?? quiz.questions?.length ?? 0} Questions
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

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="primary"
                    size="xs"
                    onClick={() => navigate(`/instructor/quizzes/${quiz.id}/questions`)}
                    className="gap-1.5 font-semibold"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    Questions
                  </Button>

                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => navigate(`/instructor/quizzes/${quiz.id}/results`)}
                    className="gap-1 font-semibold text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                  >
                    <BarChart2 className="w-3.5 h-3.5" />
                    Results
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      {/* Course Assignments & Submissions Section */}
      {assignments.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-slate-200">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-sky-600" />
            Course Assignments & Submissions ({assignments.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {assignments.map((ass) => (
              <Card key={ass.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant={ass.status === 'PUBLISHED' ? 'success' : 'warning'} size="sm">
                      {ass.status}
                    </Badge>
                    <span className="text-xs text-slate-500 truncate">
                      {ass.course?.title || 'Course'}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 truncate">{ass.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {ass.totalSubmissions ?? 0} submitted · {ass.pendingReviewCount ?? 0} pending grading
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => navigate(`/instructor/courses/${ass.courseId}/hub`)}
                >
                  Open Grading Hub
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
