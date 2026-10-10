import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { Course } from '../../types/lms';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  GraduationCap,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Clock,
  Layers,
  Sparkles,
} from 'lucide-react';

interface EnrolledCourseItem {
  courseId?: string;
  id?: string;
  enrollmentId?: string;
  title?: string;
  courseTitle?: string;
  description?: string;
  instructorName?: string;
  programmeTitle?: string;
  totalLessons?: number;
  totalLessonsCount?: number;
  completedLessons?: number;
  completedLessonsCount?: number;
  completionPercentage?: number;
  progressPercentage?: number;
  isCompleted?: boolean;
  status?: string;
  course?: Course;
}

export const MyCoursesPage: React.FC = () => {
  const navigate = useNavigate();

  const [courses, setCourses] = useState<EnrolledCourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ALL' | 'IN_PROGRESS' | 'COMPLETED'>('ALL');

  useEffect(() => {
    const fetchMyCourses = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get<any>('/api/v1/student/courses');
        const list = Array.isArray(res)
          ? res
          : res?.enrollments || res?.courses || res?.data || res?.items || [];
        setCourses(list);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Could not fetch enrolled courses.');
      } finally {
        setLoading(false);
      }
    };

    fetchMyCourses();
  }, []);

  const normalizedCourses = courses.map((item) => {
    const cId = item.courseId || item.id || item.course?.id || item.enrollmentId || '';
    const title = item.courseTitle || item.title || item.course?.title || 'Course';
    const description = item.description || item.course?.description || '';
    const instructor = item.instructorName || item.course?.instructor?.name || 'TGL Instructor';
    const programme = item.programmeTitle || item.course?.programme?.title || 'Employability';
    const total = item.totalLessons ?? item.totalLessonsCount ?? item.course?.totalLessons ?? 0;
    const completed = item.completedLessons ?? item.completedLessonsCount ?? item.course?.completedLessons ?? 0;
    const percentage =
      item.progressPercentage ??
      item.completionPercentage ??
      item.course?.completionPercentage ??
      (total > 0 ? Math.round((completed / total) * 100) : 0);
    const isCompleted = item.isCompleted ?? percentage >= 100;

    return {
      courseId: cId,
      title,
      description,
      instructor,
      programme,
      totalLessons: total,
      completedLessons: completed,
      completionPercentage: percentage,
      isCompleted,
    };
  });

  const filteredCourses = normalizedCourses.filter((c) => {
    if (activeTab === 'IN_PROGRESS') return !c.isCompleted;
    if (activeTab === 'COMPLETED') return c.isCompleted;
    return true;
  });

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading your enrolled courses..." className="py-20" />;
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="info" size="sm">
                Active Learning Path
              </Badge>
              <span className="text-xs text-slate-500 font-medium">
                {normalizedCourses.length} Enrolled Courses
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              My Enrolled Courses
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
              Track your syllabus progression, resume lessons from where you left off, and complete module assessments.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<BookOpen className="w-4 h-4 text-sky-600" />}
              onClick={() => navigate('/student/courses')}
            >
              Browse Catalogue
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Sparkles className="w-4 h-4" />}
              onClick={() => navigate('/student/ai')}
            >
              Ask AI Tutor
            </Button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="mt-6 pt-6 border-t border-slate-100 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'ALL'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Courses ({normalizedCourses.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('IN_PROGRESS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'IN_PROGRESS'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            In Progress ({normalizedCourses.filter((c) => !c.isCompleted).length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('COMPLETED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'COMPLETED'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Completed ({normalizedCourses.filter((c) => c.isCompleted).length})
          </button>
        </div>
      </div>

      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Courses List Grid */}
      {filteredCourses.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="w-8 h-8 text-slate-400" />}
          title={
            activeTab === 'COMPLETED'
              ? 'No completed courses yet'
              : activeTab === 'IN_PROGRESS'
              ? 'No courses currently in progress'
              : 'You have not enrolled in any courses yet'
          }
          description={
            normalizedCourses.length === 0
              ? 'Explore our course catalogue to discover and enroll in employability programs tailored for your career advancement.'
              : 'Try changing the active tab filter above to view your other course enrollments.'
          }
          actionLabel="Explore Course Catalogue"
          onAction={() => navigate('/student/courses')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => (
            <Card
              key={course.courseId}
              className="flex flex-col justify-between hover:shadow-md transition-shadow duration-200 border-slate-200"
            >
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="default" size="sm" className="truncate max-w-[180px]">
                    {course.programme}
                  </Badge>
                  {course.isCompleted ? (
                    <Badge variant="success" size="sm" className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Completed
                    </Badge>
                  ) : (
                    <Badge variant="info" size="sm" className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      In Progress
                    </Badge>
                  )}
                </div>

                <CardTitle className="text-base font-bold text-slate-900 line-clamp-2 leading-snug">
                  {course.title}
                </CardTitle>

                <CardDescription className="line-clamp-2 text-xs text-slate-600 leading-relaxed">
                  {course.description || 'Structured employability training module.'}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4 pt-0">
                {/* Progress bar */}
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span className="text-slate-600">Syllabus Progress</span>
                    <span className="text-sky-700">{course.completionPercentage}%</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-2 rounded-full transition-all duration-300 ${
                        course.isCompleted ? 'bg-emerald-500' : 'bg-sky-600'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, course.completionPercentage))}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {course.completedLessons} of {course.totalLessons} lessons
                    </span>
                  </div>
                  <span className="truncate max-w-[120px] font-medium text-slate-700">
                    {course.instructor}
                  </span>
                </div>
              </CardContent>

              <CardFooter className="pt-2 bg-slate-50/50 border-t border-slate-100 gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  fullWidth
                  icon={<ArrowRight className="w-3.5 h-3.5" />}
                  onClick={() => navigate(`/student/learn/${course.courseId}`)}
                >
                  {course.isCompleted ? 'Review Materials' : 'Continue Learning'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/student/courses/${course.courseId}`)}
                  aria-label={`View syllabus for ${course.title}`}
                >
                  Syllabus
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
