import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Alert } from '../components/ui/Alert';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { EmptyState } from '../components/ui/EmptyState';
import {
  GraduationCap,
  BookOpen,
  Award,
  Sparkles,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface StudentDashboardData {
  summary: {
    enrolledCoursesCount: number;
    completedCoursesCount: number;
    overallCompletionRate: number;
    quizzesAttemptedCount: number;
    averageQuizScorePercentage: number;
  };
  courses: Array<{
    courseId: string;
    courseTitle: string;
    instructorName: string;
    totalLessons: number;
    completedLessons: number;
    completionPercentage: number;
    isCompleted: boolean;
  }>;
}

export const StudentDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get<StudentDashboardData>('/api/v1/student/dashboard');
        setData(res);
      } catch (err: unknown) {
        // Fallback or error display
        setError(err instanceof Error ? err.message : 'Could not fetch dashboard metrics');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading your student learning dashboard..." className="py-20" />;
  }

  const summary = data?.summary || {
    enrolledCoursesCount: 0,
    completedCoursesCount: 0,
    overallCompletionRate: 0,
    quizzesAttemptedCount: 0,
    averageQuizScorePercentage: 0,
  };

  const courses = data?.courses || [];

  return (
    <div className="space-y-8">
      {error && (
        <Alert variant="warning" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-sky-700 via-sky-800 to-indigo-900 rounded-2xl p-6 sm:p-8 text-white shadow-md">
        <div className="max-w-3xl">
          <Badge variant="info" size="sm" className="bg-sky-600/60 text-sky-100 border-sky-500/40 mb-3">
            Active Student Portal
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
            Welcome back, {user?.name || 'Learner'}!
          </h1>
          <p className="text-sky-100 text-xs sm:text-sm leading-relaxed mb-6">
            Continue mastering your employability skills milestones. Your 24/7 AI tutor is ready to explain concepts,
            summarize lessons, and generate targeted practice assessments.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/student/courses">
              <Button size="sm" variant="primary" className="bg-white text-sky-800 hover:bg-sky-50">
                Browse Course Catalogue
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Metrics KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Enrolled Courses</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{summary.enrolledCoursesCount}</h3>
              <p className="text-[11px] text-slate-400 mt-1">Active curriculum</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Overall Completion</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">
                {Math.round(summary.overallCompletionRate)}%
              </h3>
              <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                <TrendingUp className="w-3 h-3" /> Learning pace
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Quizzes Taken</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{summary.quizzesAttemptedCount}</h3>
              <p className="text-[11px] text-slate-400 mt-1">Formative assessments</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Avg Quiz Score</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">
                {Math.round(summary.averageQuizScorePercentage)}%
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">Mastery level</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI Assistant Banner / Shortcut */}
      <Card className="border-purple-200 bg-gradient-to-r from-purple-50/60 to-white shadow-xs">
        <CardContent className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-purple-600 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                TGL AI Learning Assistant
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Stuck on a workplace concept? Generate instant practice quizzes or structured study notes.
              </p>
            </div>
          </div>
          <Link to="/student/ai">
            <Button
              size="sm"
              variant="primary"
              className="bg-purple-600 hover:bg-purple-700 focus:ring-purple-500 text-white shadow-sm"
              icon={<ArrowRight className="w-4 h-4" />}
            >
              Consult AI Assistant
            </Button>
          </Link>
        </CardContent>
      </Card>

      {/* Enrolled Courses Progress */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Current Enrolled Courses
          </h2>
          <Link to="/student/courses" className="text-xs font-semibold text-sky-600 hover:text-sky-700">
            View All Courses &rarr;
          </Link>
        </div>

        {courses.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-6 h-6 text-slate-400" />}
            title="No Course Enrollments Found"
            description="You have not enrolled in any employability skills programmes yet. Browse our verified curriculum to begin your learning journey."
            action={
              <Link to="/student/courses">
                <Button size="sm" variant="primary">
                  Explore Course Catalog
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {courses.map((course) => (
              <Card key={course.courseId} hoverEffect className="flex flex-col justify-between">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">{course.courseTitle}</h3>
                    {course.isCompleted ? (
                      <Badge variant="success" size="sm">Completed</Badge>
                    ) : (
                      <Badge variant="info" size="sm">In Progress</Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">Instructor: {course.instructorName}</p>

                  <div className="space-y-1.5 pt-2">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-slate-600">
                        {course.completedLessons} of {course.totalLessons} lessons completed
                      </span>
                      <span className="text-sky-700 font-bold">{Math.round(course.completionPercentage)}%</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-sky-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, course.completionPercentage)}%` }}
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Link to={`/student/learn/${course.courseId}`}>
                      <Button size="xs" variant="primary" icon={<ArrowRight className="w-3.5 h-3.5" />}>
                        Continue Learning
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
