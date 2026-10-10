import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { StudentProgressSummary } from '../../types/lms';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/Table';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import {
  BarChart3,
  CheckCircle2,
  BookOpen,
  Award,
  TrendingUp,
  ArrowRight,
  ShieldCheck,
  Target,
} from 'lucide-react';

export const StudentProgressPage: React.FC = () => {
  const navigate = useNavigate();

  const [progress, setProgress] = useState<StudentProgressSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProgress = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get<any>('/api/v1/student/progress');
        const summaryData: StudentProgressSummary = res?.data || res;
        setProgress(summaryData);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Could not fetch progress metrics.');
      } finally {
        setLoading(false);
      }
    };

    fetchProgress();
  }, []);

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading your progress metrics..." className="py-24" />;
  }

  const courseList = progress?.courseProgress || [];
  const overallRate = progress?.overallCompletionRate || 0;
  const avgQuiz = progress?.averageQuizScore || 0;

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="info" size="sm">
                Employability Analytics
              </Badge>
              <span className="text-xs text-slate-500 font-medium">
                Verified Database Records
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Learning Progress & Performance
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
              Real-time measurement of curriculum completion, objective assessment scores, and career skill milestone achievements.
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            icon={<BookOpen className="w-4 h-4" />}
            onClick={() => navigate('/student/my-courses')}
          >
            My Courses
          </Button>
        </div>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      {/* Aggregate Metric Tiles Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Overall Completion */}
        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Overall Completion
              </span>
              <span className="text-2xl font-black text-slate-900 leading-tight">
                {overallRate}%
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Across all enrolled modules
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Metric 2: Lessons Completed */}
        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Lessons Completed
              </span>
              <span className="text-2xl font-black text-slate-900 leading-tight">
                {progress?.totalLessonsCompleted || 0}
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Total units finished
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Metric 3: Quizzes Attempted */}
        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <Target className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Quizzes Evaluated
              </span>
              <span className="text-2xl font-black text-slate-900 leading-tight">
                {progress?.quizzesAttemptedCount || 0}
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Objective submissions
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Metric 4: Average Quiz Score */}
        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                Average Assessment Score
              </span>
              <span className="text-2xl font-black text-slate-900 leading-tight">
                {avgQuiz}%
              </span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Weighted assessment avg
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Course Breakdown Table Card */}
      <Card className="border-slate-200">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-sky-600" />
                Course-by-Course Milestone Breakdown
              </CardTitle>
              <CardDescription>
                Detailed syllabus progress and quiz performance for each enrolled course.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Course</TableHead>
                <TableHead>Lessons Completed</TableHead>
                <TableHead>Syllabus Progress</TableHead>
                <TableHead>Quizzes Taken</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {courseList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-xs text-slate-400">
                    No active course enrollments found. Enroll in a course from the catalogue to start tracking progress.
                  </TableCell>
                </TableRow>
              ) : (
                courseList.map((item) => (
                  <TableRow key={item.courseId}>
                    <TableCell>
                      <div className="max-w-[240px]">
                        <p className="font-bold text-slate-900 text-xs truncate">
                          {item.courseTitle}
                        </p>
                        {item.programmeTitle && (
                          <p className="text-[11px] text-slate-500 truncate">
                            {item.programmeTitle}
                          </p>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="text-xs text-slate-600">
                      {item.completedLessons} of {item.totalLessons} lessons
                    </TableCell>

                    <TableCell>
                      <div className="w-36 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                          <span>{item.completionPercentage}%</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-1.5 rounded-full ${
                              item.isCompleted ? 'bg-emerald-500' : 'bg-sky-600'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, item.completionPercentage))}%` }}
                          />
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="text-xs text-slate-600">
                      {item.quizzesAttempted} {item.quizzesAttempted === 1 ? 'quiz' : 'quizzes'}
                      {item.averageQuizScore !== undefined && (
                        <span className="text-[11px] text-slate-400 block font-mono">
                          (avg {item.averageQuizScore}%)
                        </span>
                      )}
                    </TableCell>

                    <TableCell>
                      {item.isCompleted ? (
                        <Badge variant="success" size="sm">
                          Completed
                        </Badge>
                      ) : (
                        <Badge variant="info" size="sm">
                          In Progress
                        </Badge>
                      )}
                    </TableCell>

                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="xs"
                        icon={<ArrowRight className="w-3.5 h-3.5" />}
                        onClick={() => navigate(`/student/learn/${item.courseId}`)}
                      >
                        Open Hub
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Employability Readiness Badge Callout */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-sky-50 via-slate-50 to-indigo-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Verified Employability Credential
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Complete 100% of curriculum milestones and score ≥70% on all course assessments to unlock program certification.
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => navigate('/student/courses')}
        >
          Explore Catalogue
        </Button>
      </div>
    </div>
  );
};
