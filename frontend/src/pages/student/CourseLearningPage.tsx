import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { Course, Module, Lesson } from '../../types/lms';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import {
  CheckCircle2,
  Circle,
  Video,
  FileText,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Award,
  Layers,
  ArrowLeft,
  ExternalLink,
  Download,
  Menu,
} from 'lucide-react';

export const CourseLearningPage: React.FC = () => {
  const { courseId, lessonId: paramLessonId } = useParams<{
    courseId: string;
    lessonId?: string;
  }>();
  const navigate = useNavigate();

  const [course, setCourse] = useState<Course | null>(null);
  const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Completed lessons set
  const [completedLessonIds, setCompletedLessonIds] = useState<Set<string>>(new Set());

  // Fetch Course details and curriculum
  const fetchCurriculum = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch course details
      const courseRes = await api.get<any>(`/api/v1/courses/${courseId}`);
      const courseData: Course = courseRes?.course || courseRes?.data || courseRes;
      setCourse(courseData);

      // Check enrollment guard
      const isUserEnrolled = Boolean(
        courseData.isEnrolled ??
        courseData.enrollment?.isEnrolled ??
        (courseData as any)?.enrollment?.hasContentAccess ??
        false
      );
      if (!isUserEnrolled) {
        setError('You are not currently enrolled in this course. Please enroll to view curriculum.');
        setLoading(false);
        return;
      }

      // 2. Fetch course progress to populate completed lessons
      try {
        const progressRes = await api.get<any>(`/api/v1/courses/${courseId}/progress`);
        const progressData = progressRes?.data || progressRes;
        if (Array.isArray(progressData?.completedLessonIds)) {
          setCompletedLessonIds(new Set(progressData.completedLessonIds));
        }
      } catch {
        // Fallback: continue with syllabus
      }

      // 3. Find target lesson
      const allLessons: Lesson[] = [];
      (courseData.modules || []).forEach((m: Module) => {
        (m.lessons || []).forEach((l: Lesson) => {
          allLessons.push(l);
        });
      });

      let targetLesson: Lesson | null = null;
      if (paramLessonId) {
        targetLesson = allLessons.find((l) => l.id === paramLessonId) || null;
      }
      if (!targetLesson && allLessons.length > 0) {
        // Select first uncompleted or first lesson
        targetLesson = allLessons[0] ?? null;
      }

      if (targetLesson) {
        // Fetch full lesson content if needed
        try {
          const lessonRes = await api.get<any>(`/api/v1/lessons/${targetLesson.id}`);
          const lessonDetails: Lesson = lessonRes?.data || lessonRes;
          setCurrentLesson({ ...targetLesson, ...lessonDetails });
        } catch {
          setCurrentLesson(targetLesson);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load course materials.');
    } finally {
      setLoading(false);
    }
  }, [courseId, paramLessonId]);

  useEffect(() => {
    fetchCurriculum();
  }, [fetchCurriculum]);

  // Mark current lesson completed
  const handleMarkComplete = async () => {
    if (!currentLesson) return;
    setCompleting(true);
    setFeedbackMsg(null);
    try {
      await api.post(`/api/v1/lessons/${currentLesson.id}/complete`);
      setCompletedLessonIds((prev) => new Set([...prev, currentLesson.id]));
      setFeedbackMsg('Lesson marked as completed!');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not mark lesson complete.');
    } finally {
      setCompleting(false);
    }
  };

  // Switch active lesson
  const handleSelectLesson = async (lesson: Lesson) => {
    setSidebarOpen(false);
    setFeedbackMsg(null);
    setError(null);
    setCurrentLesson(lesson);
    navigate(`/student/learn/${courseId}/lessons/${lesson.id}`, { replace: true });

    try {
      const lessonRes = await api.get<any>(`/api/v1/lessons/${lesson.id}`);
      const lessonDetails: Lesson = lessonRes?.data || lessonRes;
      setCurrentLesson({ ...lesson, ...lessonDetails });
    } catch {
      // already set
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading lesson player & curriculum..." className="py-24" />;
  }

  if (error && !course) {
    return (
      <div className="space-y-4">
        <Button
          variant="ghost"
          size="sm"
          icon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate('/student/my-courses')}
        >
          Back to My Courses
        </Button>
        <Alert variant="danger">{error}</Alert>
      </div>
    );
  }

  const modules = course?.modules || [];
  const allLessons: Lesson[] = [];
  modules.forEach((m) => {
    (m.lessons || []).forEach((l) => allLessons.push(l));
  });

  const currentIndex = currentLesson
    ? allLessons.findIndex((l) => l.id === currentLesson.id)
    : -1;
  const prevLesson = currentIndex > 0 ? allLessons[currentIndex - 1] : null;
  const nextLesson = currentIndex >= 0 && currentIndex < allLessons.length - 1
    ? allLessons[currentIndex + 1]
    : null;

  const isCurrentCompleted = currentLesson ? completedLessonIds.has(currentLesson.id) : false;
  const completedCount = completedLessonIds.size;
  const totalLessonsCount = allLessons.length;
  const progressPercent = totalLessonsCount > 0
    ? Math.round((completedCount / totalLessonsCount) * 100)
    : 0;

  return (
    <div className="space-y-4">
      {/* Top Learning Navigation Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="xs"
            icon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={() => navigate('/student/my-courses')}
          >
            Courses
          </Button>
          <div className="h-4 w-[1px] bg-slate-200" />
          <div>
            <h1 className="text-xs sm:text-sm font-bold text-slate-900 truncate max-w-[240px] sm:max-w-md">
              {course?.title}
            </h1>
            <p className="text-[11px] text-slate-500 hidden sm:block">
              {completedCount} of {totalLessonsCount} lessons completed ({progressPercent}%)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Mobile drawer toggle */}
          <Button
            variant="outline"
            size="xs"
            className="lg:hidden"
            icon={<Menu className="w-3.5 h-3.5" />}
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            Syllabus
          </Button>

          {/* Ask AI Tutor with context */}
          <Button
            variant="outline"
            size="xs"
            icon={<Sparkles className="w-3.5 h-3.5 text-purple-500" />}
            onClick={() =>
              navigate('/student/ai', {
                state: {
                  courseId: course?.id,
                  courseTitle: course?.title,
                  lessonId: currentLesson?.id,
                  lessonTitle: currentLesson?.title,
                },
              })
            }
          >
            Ask AI Tutor
          </Button>

          {course?.quizzes && course.quizzes.length > 0 && course.quizzes[0] && (
            <Button
              variant="secondary"
              size="xs"
              icon={<Award className="w-3.5 h-3.5 text-amber-600" />}
              onClick={() => navigate(`/student/quizzes/${course.quizzes![0]!.id}`)}
            >
              Course Quiz
            </Button>
          )}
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

      {/* Main Learning Hub Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Lesson Material Viewport (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {currentLesson ? (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
              {/* Lesson Header */}
              <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Badge variant="outline" size="sm" className="capitalize text-[10px]">
                      {currentLesson.contentType.toLowerCase()}
                    </Badge>
                    {isCurrentCompleted ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Completed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                        <Circle className="w-3.5 h-3.5" />
                        In Progress
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    {currentLesson.title}
                  </h2>
                </div>

                {/* Mark complete button */}
                <Button
                  variant={isCurrentCompleted ? 'outline' : 'primary'}
                  size="sm"
                  isLoading={completing}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={handleMarkComplete}
                  disabled={isCurrentCompleted}
                >
                  {isCurrentCompleted ? 'Completed' : 'Mark as Complete'}
                </Button>
              </div>

              {/* Lesson Content Area */}
              <div className="p-6 sm:p-8 min-h-[380px]">
                {/* 1. VIDEO CONTENT */}
                {currentLesson.contentType === 'VIDEO' ? (
                  <div className="space-y-4">
                    <div className="aspect-video w-full rounded-xl bg-slate-900 flex flex-col items-center justify-center text-white p-6 shadow-inner relative overflow-hidden">
                      <Video className="w-16 h-16 text-sky-400 opacity-80 mb-3" />
                      <p className="text-sm font-semibold max-w-md text-center">
                        External Multimedia Lecture Stream
                      </p>
                      <p className="text-xs text-slate-400 mt-1 max-w-md text-center break-all font-mono">
                        {currentLesson.contentRef}
                      </p>
                      <div className="mt-4">
                        <a
                          href={currentLesson.contentRef}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open Video Stream
                        </a>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                      <strong>Viewing Note:</strong> If the streaming provider restricts embedded playback, click the button above to view the lecture in a dedicated window.
                    </div>
                  </div>
                ) : currentLesson.contentType === 'DOCUMENT' ? (
                  /* 2. DOCUMENT CONTENT */
                  <div className="space-y-4">
                    <div className="p-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center text-center">
                      <FileText className="w-12 h-12 text-amber-500 mb-3" />
                      <h3 className="text-base font-bold text-slate-800">
                        Course Resource Document
                      </h3>
                      <p className="text-xs text-slate-500 max-w-md mt-1">
                        This lesson includes downloadable supplementary reading and exercise materials.
                      </p>
                      <div className="mt-5">
                        <a
                          href={currentLesson.contentRef}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-medium text-xs transition"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download Document ({currentLesson.title})
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* 3. TEXT / ARTICLE CONTENT */
                  <div className="prose prose-slate max-w-none text-slate-800 text-sm leading-relaxed space-y-4">
                    <div className="bg-sky-50/50 border-l-4 border-sky-500 p-4 rounded-r-lg mb-6">
                      <p className="text-xs font-semibold text-sky-900 mb-0">
                        Lesson Overview & Key Takeaways
                      </p>
                      <p className="text-xs text-sky-800 mt-1 mb-0">
                        Master the core principles described below. You can summarize or ask questions about this content with the AI Tutor at any point.
                      </p>
                    </div>

                    <div className="whitespace-pre-line text-sm text-slate-700 leading-relaxed">
                      {currentLesson.contentRef ||
                        (currentLesson as any).textContent ||
                        'Detailed instructional text content for this learning unit.'}
                    </div>
                  </div>
                )}
              </div>

              {/* Lesson Footer Navigation Buttons */}
              <div className="p-4 sm:p-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-4">
                {prevLesson ? (
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<ChevronLeft className="w-4 h-4" />}
                    onClick={() => handleSelectLesson(prevLesson)}
                  >
                    Previous Lesson
                  </Button>
                ) : (
                  <div />
                )}

                {nextLesson ? (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<ChevronRight className="w-4 h-4" />}
                    onClick={() => handleSelectLesson(nextLesson)}
                  >
                    Next Lesson
                  </Button>
                ) : (
                  course?.quizzes && course.quizzes.length > 0 && course.quizzes[0] ? (
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<Award className="w-4 h-4" />}
                      onClick={() => navigate(`/student/quizzes/${course.quizzes![0]!.id}`)}
                    >
                      Start Final Assessment
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<CheckCircle2 className="w-4 h-4" />}
                      onClick={() => navigate('/student/progress')}
                    >
                      View Completion Progress
                    </Button>
                  )
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-xs text-slate-500">
              No lesson selected. Please choose a lesson from the curriculum syllabus.
            </div>
          )}
        </div>

        {/* Right: Module & Lesson Tree Navigation (4 cols desktop, modal drawer on mobile) */}
        <div
          className={`lg:col-span-4 bg-white border border-slate-200 rounded-2xl shadow-xs p-5 space-y-4 ${
            sidebarOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-600" />
              <h3 className="font-bold text-slate-900 text-sm">Course Modules</h3>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {progressPercent}% Done
            </span>
          </div>

          {/* Module Hierarchy Accordions */}
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            {modules.map((module, mIdx) => (
              <div key={module.id} className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center text-[10px]">
                    {mIdx + 1}
                  </span>
                  <span className="truncate">{module.title}</span>
                </div>

                <div className="pl-3 space-y-1 border-l-2 border-slate-100 ml-2.5">
                  {(module.lessons || []).map((lesson, lIdx) => {
                    const isActive = currentLesson?.id === lesson.id;
                    const isDone = completedLessonIds.has(lesson.id);

                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => handleSelectLesson(lesson)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                          isActive
                            ? 'bg-sky-50 text-sky-700 font-bold border border-sky-200'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          {isDone ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                          )}
                          <span className="truncate">
                            {mIdx + 1}.{lIdx + 1} {lesson.title}
                          </span>
                        </div>

                        <span className="shrink-0 text-[10px] text-slate-400 capitalize">
                          {lesson.contentType.toLowerCase()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Quizzes CTA in Syllabus */}
          {course?.quizzes && course.quizzes.length > 0 && (
            <div className="pt-3 border-t border-slate-100">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                Module Quizzes
              </span>
              {course.quizzes.map((quiz) => (
                <Link
                  key={quiz.id}
                  to={`/student/quizzes/${quiz.id}`}
                  className="flex items-center justify-between p-2.5 rounded-lg border border-amber-200 bg-amber-50/50 hover:bg-amber-100/50 text-xs text-amber-900 font-semibold transition"
                >
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-600" />
                    <span className="truncate">{quiz.title}</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
