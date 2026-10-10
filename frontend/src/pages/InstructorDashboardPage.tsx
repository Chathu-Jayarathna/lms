import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Card, CardContent } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { EmptyState } from '../components/ui/EmptyState';
import {
  Users,
  BookOpenCheck,
  Award,
  TrendingUp,
} from 'lucide-react';

interface InstructorDashboardData {
  metrics: {
    assignedCoursesCount: number;
    totalEnrolledStudents: number;
    averageCompletionRate: number;
    totalQuizzesCreated: number;
  };
  courses: Array<{
    id: string;
    title: string;
    publicationStatus: string;
    enrolledCount: number;
    modulesCount: number;
    quizzesCount: number;
    avgCompletionRate: number;
  }>;
}

export const InstructorDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<InstructorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      setLoading(true);
      try {
        const res = await api.get<InstructorDashboardData>('/api/v1/instructor/dashboard');
        setData(res);
      } catch {
        // Fallback gracefully
        setData({
          metrics: {
            assignedCoursesCount: 0,
            totalEnrolledStudents: 0,
            averageCompletionRate: 0,
            totalQuizzesCreated: 0,
          },
          courses: [],
        });
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading instructor dashboard..." className="py-20" />;
  }

  const metrics = data?.metrics || {
    assignedCoursesCount: 0,
    totalEnrolledStudents: 0,
    averageCompletionRate: 0,
    totalQuizzesCreated: 0,
  };

  const courses = data?.courses || [];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-amber-700 via-amber-800 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md">
        <div className="max-w-3xl">
          <Badge variant="warning" size="sm" className="bg-amber-600/60 text-amber-100 border-amber-500/40 mb-3">
            Trainer & Instructor Portal
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
            Welcome, Instructor {user?.name}!
          </h1>
          <p className="text-amber-100 text-xs sm:text-sm leading-relaxed mb-6">
            Manage your vocational curriculum, monitor real-time learner progress, review auto-graded assessment submissions, and track student employability readiness.
          </p>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Assigned Courses</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{metrics.assignedCoursesCount}</h3>
              <p className="text-[11px] text-slate-400 mt-1">Teaching portfolio</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <BookOpenCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Active Learners</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{metrics.totalEnrolledStudents}</h3>
              <p className="text-[11px] text-slate-400 mt-1">Total enrollments</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Avg Completion Rate</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">
                {Math.round(metrics.averageCompletionRate)}%
              </h3>
              <p className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1 font-medium">
                <TrendingUp className="w-3 h-3" /> Class progression
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Quizzes Authored</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{metrics.totalQuizzesCreated}</h3>
              <p className="text-[11px] text-slate-400 mt-1">Objective assessments</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Courses Managed */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Assigned Teaching Courses
          </h2>
        </div>

        {courses.length === 0 ? (
          <EmptyState
            icon={<BookOpenCheck className="w-6 h-6 text-slate-400" />}
            title="No Courses Assigned"
            description="You currently do not have any teaching courses assigned. Contact a platform administrator to be assigned to active programmes."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {courses.map((course) => (
              <Card key={course.id} hoverEffect className="flex flex-col justify-between">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">{course.title}</h3>
                    <Badge variant={course.publicationStatus === 'PUBLISHED' ? 'success' : 'default'} size="sm">
                      {course.publicationStatus}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-xs text-slate-600">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Students</span>
                      <span className="font-bold text-slate-800">{course.enrolledCount}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Modules</span>
                      <span className="font-bold text-slate-800">{course.modulesCount}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Quizzes</span>
                      <span className="font-bold text-slate-800">{course.quizzesCount}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-slate-500">Cohort Completion:</span>
                    <span className="font-bold text-amber-700">{Math.round(course.avgCompletionRate)}%</span>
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
