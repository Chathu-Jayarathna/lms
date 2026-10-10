import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { Course } from '../../types/lms';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import {
  BookOpen,
  User as UserIcon,
  CheckCircle,
  Clock,
  Layers,
  ArrowLeft,
  ArrowRight,
  FileText,
  Video,
  Award,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export const CourseDetailPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();

  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState(false);

  // Expanded modules state
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});

  const fetchCourse = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<any>(`/api/v1/courses/${courseId}`);
      const courseData: Course = res?.data || res;
      setCourse(courseData);

      // Expand all modules by default
      if (courseData.modules) {
        const initialExpanded: Record<string, boolean> = {};
        courseData.modules.forEach((m) => {
          initialExpanded[m.id] = true;
        });
        setExpandedModules(initialExpanded);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load course details.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchCourse();
  }, [fetchCourse]);

  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  const handleEnroll = async () => {
    if (!courseId) return;
    setEnrolling(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.post(`/api/v1/courses/${courseId}/enroll`);
      setSuccessMsg('You are now enrolled in this course!');
      await fetchCourse();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Enrollment failed.');
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading course curriculum..." className="py-20" />;
  }

  if (error || !course) {
    return (
      <div className="space-y-4">
        <Button
          variant="ghost"
          size="sm"
          icon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate('/student/courses')}
        >
          Back to Catalogue
        </Button>
        <Alert variant="danger">
          {error || 'Course not found or could not be loaded.'}
        </Alert>
      </div>
    );
  }

  const isEnrolled = course.isEnrolled;
  const modules = course.modules || [];
  const totalLessons = modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0);

  return (
    <div className="space-y-8">
      {/* Back button */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          icon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate('/student/courses')}
        >
          Back to Course Catalogue
        </Button>
      </div>

      {successMsg && (
        <Alert variant="success" onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}

      {/* Hero Overview Card */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-sky-950 rounded-2xl p-6 sm:p-10 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info" size="sm" className="bg-sky-600/60 text-sky-100 border-sky-400/30">
                {course.programme?.title || 'Employability Curriculum'}
              </Badge>
              {isEnrolled && (
                <Badge variant="success" size="sm" className="bg-emerald-600/60 text-emerald-100 border-emerald-400/30">
                  <CheckCircle className="w-3 h-3 mr-1 inline" />
                  Active Enrollment
                </Badge>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              {course.title}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {course.description}
            </p>

            {/* Quick Metadata Badges */}
            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-sky-400" />
                <span>Instructor: <strong className="text-white">{course.instructor?.name || 'TGL Trainer'}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-sky-400" />
                <span>{modules.length} Modules ({totalLessons} Lessons)</span>
              </div>
              {course.quizzes && course.quizzes.length > 0 && (
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-400" />
                  <span>{course.quizzes.length} Knowledge Assessments</span>
                </div>
              )}
            </div>
          </div>

          {/* Action Callout Box */}
          <div className="lg:shrink-0 bg-white/10 backdrop-blur-md rounded-xl p-6 border border-white/15 w-full lg:w-80 space-y-4">
            <div className="text-center sm:text-left">
              <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block">
                Access Level
              </span>
              <p className="text-lg font-bold text-white mt-0.5">
                {isEnrolled ? 'Full Access Granted' : 'Open for Enrollment'}
              </p>
            </div>

            {isEnrolled ? (
              <Button
                variant="primary"
                size="md"
                fullWidth
                icon={<ArrowRight className="w-4 h-4" />}
                onClick={() => navigate(`/student/learn/${course.id}`)}
              >
                Go to Learning Hub
              </Button>
            ) : (
              <Button
                variant="primary"
                size="md"
                fullWidth
                isLoading={enrolling}
                onClick={handleEnroll}
              >
                Enroll Now
              </Button>
            )}

            <p className="text-[11px] text-slate-400 text-center leading-normal">
              Includes access to interactive learning modules, videos, and 24/7 AI-powered academic assistance.
            </p>
          </div>
        </div>
      </div>

      {/* Curriculum Syllabus & Modules Section */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-sky-600" />
              Curriculum Syllabus
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Explore the structured modules and lessons included in this training course.
            </p>
          </div>

          <div className="text-xs font-semibold text-slate-600">
            {modules.length} Modules • {totalLessons} Lessons
          </div>
        </div>

        {modules.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-xs text-slate-500">
              No syllabus modules have been published for this course yet.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {modules.map((module, mIdx) => {
              const isExpanded = Boolean(expandedModules[module.id]);
              const lessons = module.lessons || [];

              return (
                <div
                  key={module.id}
                  className="border border-slate-200 rounded-xl bg-white overflow-hidden shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => toggleModule(module.id)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left bg-slate-50/70 hover:bg-slate-100/70 transition-colors"
                    aria-expanded={isExpanded}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-xs shrink-0">
                        {mIdx + 1}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {module.title}
                        </h3>
                        {module.description && (
                          <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                            {module.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span>{lessons.length} {lessons.length === 1 ? 'lesson' : 'lessons'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="divide-y divide-slate-100 px-5 py-2">
                      {lessons.length === 0 ? (
                        <p className="py-3 text-xs text-slate-400 italic">
                          No lessons published under this module.
                        </p>
                      ) : (
                        lessons.map((lesson, lIdx) => (
                          <div
                            key={lesson.id}
                            className="py-3 flex items-center justify-between gap-4 text-xs"
                          >
                            <div className="flex items-center gap-3">
                              <span className="text-slate-400 font-mono text-[11px] w-6 shrink-0">
                                {mIdx + 1}.{lIdx + 1}
                              </span>

                              {lesson.contentType === 'VIDEO' ? (
                                <Video className="w-4 h-4 text-indigo-500 shrink-0" />
                              ) : lesson.contentType === 'DOCUMENT' ? (
                                <FileText className="w-4 h-4 text-amber-500 shrink-0" />
                              ) : (
                                <BookOpen className="w-4 h-4 text-sky-500 shrink-0" />
                              )}

                              <span className="font-medium text-slate-800">
                                {lesson.title}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <Badge variant="outline" size="sm" className="capitalize text-[10px]">
                                {lesson.contentType.toLowerCase()}
                              </Badge>

                              {isEnrolled && (
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() =>
                                    navigate(`/student/learn/${course.id}/lessons/${lesson.id}`)
                                  }
                                >
                                  View
                                </Button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quizzes & Assessments Card if any */}
      {course.quizzes && course.quizzes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-500" />
              Assessments & Quizzes
            </CardTitle>
            <CardDescription>
              Validate your knowledge and earn course completion credentials.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100">
            {course.quizzes.map((quiz) => (
              <div
                key={quiz.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">{quiz.title}</h4>
                  <p className="text-slate-500 text-xs mt-0.5 line-clamp-1">
                    {quiz.instructions || 'Standard assessment quiz'}
                  </p>
                  <div className="flex items-center gap-4 text-slate-500 mt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {quiz.timeLimitMinutes > 0 ? `${quiz.timeLimitMinutes} mins` : 'Untimed'}
                    </span>
                    <span>Max Attempts: {quiz.maxAttempts || 'Unlimited'}</span>
                  </div>
                </div>

                <div>
                  {isEnrolled ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate(`/student/quizzes/${quiz.id}`)}
                    >
                      Take Quiz
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled
                      title="Enroll to unlock this assessment"
                    >
                      Locked
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
