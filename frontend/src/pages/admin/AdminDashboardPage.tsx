import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { AdminDashboardOverview } from '../../types/lms';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Alert,
  ErrorState,
  SkeletonKPI,
  DonutChart,
} from '../../components/ui';
import {
  Users,
  Layers,
  BookOpen,
  Award,
  ShieldCheck,
  CheckCircle,
  ArrowRight,
  TrendingUp,
  FileText,
  Server,
  Bell,
  Clock,
  ExternalLink,
} from 'lucide-react';

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<AdminDashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<any>('/api/v1/admin/dashboard');
      const dashData: AdminDashboardOverview = res?.data || res;
      setData(dashData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch administrator metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  if (loading) {
    return (
      <div className="space-y-8 py-4">
        <div className="h-44 rounded-2xl bg-slate-200 animate-pulse" />
        <SkeletonKPI count={4} />
      </div>
    );
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Could Not Load Administrator Dashboard"
        message={error}
        onRetry={fetchDashboard}
      />
    );
  }

  const users = data?.users || { totalUsers: 0, studentsCount: 0, instructorsCount: 0, adminsCount: 0 };
  const programmes = data?.programmes || { totalProgrammes: 0, activeProgrammes: 0 };
  const courses = data?.courses || { totalCourses: 0, publishedCourses: 0, draftCourses: 0, archivedCourses: 0 };
  const enrollments = data?.enrollments || {
    totalEnrollments: 0,
    activeEnrollments: 0,
    completedEnrollments: 0,
    droppedEnrollments: 0,
    globalCompletionRate: 0,
  };
  const assessments = data?.assessments || {
    totalQuizzes: 0,
    totalAttempts: 0,
    evaluatedCount: 0,
    averageAssessmentScore: 0,
    passRate: 0,
  };
  const recentActivity: AdminDashboardOverview['recentActivity'] = {
    enrollments: Array.isArray(data?.recentActivity?.enrollments) ? data.recentActivity.enrollments : [],
    completions: Array.isArray(data?.recentActivity?.completions) ? data.recentActivity.completions : [],
    assessments: Array.isArray(data?.recentActivity?.assessments) ? data.recentActivity.assessments : [],
  };
  const pendingApprovalCourses = Array.isArray(data?.pendingApprovalCourses) ? data.pendingApprovalCourses : [];
  const recentNotifications = Array.isArray(data?.recentNotifications) ? data.recentNotifications : [];
  const unreadNotificationsCount = data?.unreadNotificationsCount ?? recentNotifications.filter((n) => !n.isRead).length;

  const handleMarkNotificationRead = async (notifId: string) => {
    try {
      await api.patch(`/api/v1/notifications/${notifId}/read`);
      setData((prev) =>
        prev
          ? {
              ...prev,
              unreadNotificationsCount: Math.max(0, (prev.unreadNotificationsCount ?? 0) - 1),
              recentNotifications: (prev.recentNotifications || []).map((n) =>
                n.id === notifId ? { ...n, isRead: true } : n
              ),
            }
          : prev
      );
      window.dispatchEvent(new Event('tgl:notifications-updated'));
    } catch {
      // non-fatal
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md border border-slate-800 relative overflow-hidden">
        <div className="max-w-3xl relative z-10">
          <div className="flex items-center gap-2 mb-3">
            <Badge variant="danger" size="sm" className="bg-rose-950/60 text-rose-200 border-rose-800/40">
              Platform Administrator Portal
            </Badge>
            <span className="text-xs text-indigo-300 font-mono">Central Governance</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
            Platform Governance: {user?.name}
          </h1>
          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-6 max-w-2xl">
            Oversee multi-tenant employability programmes, manage role allocations, enforce course publication standards, audit security events, and inspect system-wide completion telemetry.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/admin/users')}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold border-none gap-2"
            >
              <Users className="w-4 h-4" />
              Manage Users & Roles
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/admin/enrollments')}
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700 gap-2"
            >
              <CheckCircle className="w-4 h-4" />
              Enrollment Approvals
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/admin/programmes')}
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700 gap-2"
            >
              <Layers className="w-4 h-4" />
              Programmes
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/admin/notifications')}
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700 gap-2"
            >
              <Bell className="w-4 h-4" />
              Notifications {unreadNotificationsCount > 0 ? `(${unreadNotificationsCount})` : ''}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/admin/system')}
              className="bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700 gap-2"
            >
              <Server className="w-4 h-4" />
              System Telemetry
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Administrative Data Warning" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Aggregate KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Users */}
        <Card className="hover:border-slate-300 transition-colors">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Accounts
              </span>
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900 mt-2 tabular-nums">{users.totalUsers}</h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-xs text-slate-500">
              <span className="text-indigo-600 font-semibold whitespace-nowrap">{users.studentsCount} Students</span>
              <span>•</span>
              <span className="text-amber-600 font-semibold whitespace-nowrap">{users.instructorsCount} Instructors</span>
              <span>•</span>
              <span className="text-rose-600 font-semibold whitespace-nowrap">{users.adminsCount} Admins</span>
            </div>
          </CardContent>
        </Card>

        {/* Training Programmes */}
        <Card className="hover:border-slate-300 transition-colors">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Training Programmes
              </span>
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                <Layers className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900 mt-2 tabular-nums">{programmes.totalProgrammes}</h3>
            <p className="text-xs text-slate-500 mt-2">
              <span className="text-emerald-600 font-semibold">{programmes.activeProgrammes} Active</span> programmes across ESDP tracks
            </p>
          </CardContent>
        </Card>

        {/* Course Catalog */}
        <Card className="hover:border-slate-300 transition-colors">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Course Catalog
              </span>
              <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
                <BookOpen className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900 mt-2 tabular-nums">{courses.totalCourses}</h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-xs text-slate-500">
              <span className="text-emerald-600 font-semibold whitespace-nowrap">{courses.publishedCourses} Published</span>
              <span>•</span>
              <span className="text-amber-600 font-semibold whitespace-nowrap">{courses.draftCourses} Drafts</span>
              <span>•</span>
              <span className="text-slate-500 font-semibold whitespace-nowrap">{courses.archivedCourses} Archived</span>
            </div>
          </CardContent>
        </Card>

        {/* Global Completion Rate */}
        <Card className="hover:border-slate-300 transition-colors">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Completion Rate
              </span>
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <h3 className="text-2xl font-extrabold text-slate-900 mt-2 tabular-nums">{enrollments.globalCompletionRate}%</h3>
            <p className="text-xs text-slate-500 mt-2">
              <span className="text-emerald-600 font-semibold">{enrollments.completedEnrollments} completed</span> of {enrollments.totalEnrollments} enrollments
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pending Course Submissions & Admin Notifications Area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-amber-200/80">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-600" />
                <CardTitle className="text-sm">Pending Course Approval Queue</CardTitle>
              </div>
              <Badge variant={pendingApprovalCourses.length > 0 ? 'warning' : 'success'} size="sm">
                {pendingApprovalCourses.length} Pending
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Courses submitted by trainers awaiting administrative inspection and approval
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingApprovalCourses.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No trainer courses are currently pending review.
              </p>
            ) : (
              pendingApprovalCourses.slice(0, 5).map((course) => (
                <div
                  key={course.id}
                  className="p-3 rounded-xl border border-slate-200 bg-amber-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-bold text-slate-900 truncate">{course.title}</p>
                      <Badge variant="warning" size="sm">PENDING_APPROVAL</Badge>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Trainer: <span className="font-semibold">{course.instructor?.name || 'Assigned Trainer'}</span>
                      {' • '}
                      Programme: <span className="font-semibold">{course.programme?.title || 'Unassigned'}</span>
                      {course.examCode ? ` • Cert: ${course.examCode}` : ''}
                    </p>
                    {course.submittedForApprovalAt && (
                      <p className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Submitted {new Date(course.submittedForApprovalAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="xs"
                      onClick={() => navigate(`/admin/courses/${course.id}`)}
                      className="gap-1"
                    >
                      <span>Review</span>
                      <ExternalLink className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))
            )}
            <div className="pt-1">
              <Button
                variant="ghost"
                size="xs"
                onClick={() => navigate('/admin/courses?lifecycle=PENDING_APPROVAL')}
                className="w-full justify-between text-indigo-600 hover:text-indigo-700"
              >
                <span>Open Full Course Oversight Queue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-sky-600" />
                <CardTitle className="text-sm">Admin Notification Feed</CardTitle>
              </div>
              <Badge variant={unreadNotificationsCount > 0 ? 'danger' : 'default'} size="sm">
                {unreadNotificationsCount} Unread
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Real-time alerts for course submissions and governance events
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentNotifications.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                No notifications recorded yet.
              </p>
            ) : (
              recentNotifications.slice(0, 5).map((notif) => {
                const targetUrl = notif.actionUrl || (notif.courseId ? `/admin/courses/${notif.courseId}` : '/admin/notifications');
                return (
                  <div
                    key={notif.id}
                    className={`p-3 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                      !notif.isRead ? 'border-sky-200 bg-sky-50/50' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!notif.isRead && <span className="w-2 h-2 rounded-full bg-sky-600 inline-block" />}
                        <p className="text-xs font-bold text-slate-900 truncate">{notif.title}</p>
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2">{notif.content}</p>
                      <span className="text-[10px] text-slate-400 block">
                        {new Date(notif.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!notif.isRead && (
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => void handleMarkNotificationRead(notif.id)}
                        >
                          Mark Read
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={async () => {
                          if (!notif.isRead) {
                            await handleMarkNotificationRead(notif.id);
                          }
                          navigate(targetUrl);
                        }}
                        className="text-sky-700 hover:text-sky-800 gap-1"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
            <div className="pt-1">
              <Button
                variant="ghost"
                size="xs"
                onClick={() => navigate('/admin/notifications')}
                className="w-full justify-between text-indigo-600 hover:text-indigo-700"
              >
                <span>Open Admin Notification Centre</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Real-Data Platform Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Role Distribution</CardTitle>
            <CardDescription>Platform accounts across student, trainer, and admin roles</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutChart
              ariaLabel="User role distribution"
              centerValue={users.totalUsers}
              centerLabel="Users"
              segments={[
                { label: 'Students', value: users.studentsCount, tone: 'indigo' },
                { label: 'Instructors', value: users.instructorsCount, tone: 'amber' },
                { label: 'Admins', value: users.adminsCount, tone: 'rose' },
              ]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Catalog Publication Mix</CardTitle>
            <CardDescription>Approval and release readiness of platform courses</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutChart
              ariaLabel="Course publication status distribution"
              centerValue={courses.totalCourses}
              centerLabel="Courses"
              segments={[
                { label: 'Published', value: courses.publishedCourses, tone: 'emerald' },
                { label: 'Pending / Draft', value: courses.draftCourses, tone: 'amber' },
                { label: 'Archived', value: courses.archivedCourses, tone: 'slate' },
              ]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Enrollment Outcomes</CardTitle>
            <CardDescription>Active vs completed vs dropped learner tracks</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutChart
              ariaLabel="Enrollment outcomes distribution"
              centerValue={enrollments.totalEnrollments}
              centerLabel="Enrollments"
              segments={[
                { label: 'Active', value: enrollments.activeEnrollments, tone: 'sky' },
                { label: 'Completed', value: enrollments.completedEnrollments, tone: 'emerald' },
                { label: 'Dropped', value: enrollments.droppedEnrollments, tone: 'rose' },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      {/* Secondary Metrics & Reports Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Assessment Benchmark Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-purple-700">
              <Award className="w-4 h-4" />
              <CardTitle className="text-sm">Assessment Benchmarks</CardTitle>
            </div>
            <CardDescription className="text-xs">Objective testing performance across cohorts</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs text-slate-600">Total Quizzes Authored</span>
              <span className="text-xs font-bold text-slate-900">{assessments.totalQuizzes}</span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs text-slate-600">Total Submissions Evaluated</span>
              <span className="text-xs font-bold text-slate-900">{assessments.evaluatedCount}</span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs text-slate-600">Platform Average Score</span>
              <span className="text-xs font-bold text-indigo-700">{assessments.averageAssessmentScore}%</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-600">Assessment Pass Rate</span>
              <span className="text-xs font-bold text-emerald-700">{assessments.passRate}%</span>
            </div>
            <div className="pt-2">
              <Button
                variant="ghost"
                size="xs"
                onClick={() => navigate('/admin/reports')}
                className="w-full justify-between text-indigo-600 hover:text-indigo-700"
              >
                <span>Detailed Assessment Reports</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Operational Quick Actions */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2 text-slate-900">
              <ShieldCheck className="w-4 h-4 text-rose-600" />
              <CardTitle className="text-sm">Administrative Oversight Modules</CardTitle>
            </div>
            <CardDescription className="text-xs">Direct access to core governance workflows</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              onClick={() => navigate('/admin/users')}
              className="p-4 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">User Directory & Roles</span>
                <Users className="w-4 h-4 text-indigo-600" />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Assign instructor roles, manage student statuses, and create platform users.
              </p>
            </div>

            <div
              onClick={() => navigate('/admin/enrollments')}
              className="p-4 rounded-xl border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/30 transition-all cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Programme Enrollment Approvals</span>
                <CheckCircle className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Review pending student programme enrollment requests, approve learners, or reject with feedback.
              </p>
            </div>

            <div
              onClick={() => navigate('/admin/programmes')}
              className="p-4 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/30 transition-all cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Training Programmes</span>
                <Layers className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Configure ESDP, Corporate, and Government employability pathways.
              </p>
            </div>

            <div
              onClick={() => navigate('/admin/courses')}
              className="p-4 rounded-xl border border-slate-200 hover:border-amber-300 hover:bg-amber-50/30 transition-all cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Course Oversight</span>
                <BookOpen className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Review course drafts, assign instructors, manage publication, and audit syllabi.
              </p>
            </div>

            <div
              onClick={() => navigate('/admin/reports')}
              className="p-4 rounded-xl border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/30 transition-all cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Platform Reports</span>
                <FileText className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Filter and export enrollment, completion, and assessment statistics.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent System Activity Stream */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Recent Enrollments */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xs uppercase tracking-wider text-slate-500">Recent Enrollments</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentActivity.enrollments.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No recent enrollments recorded.</p>
            ) : (
              recentActivity.enrollments.slice(0, 5).map((item) => (
                <div key={item.id} className="text-xs space-y-0.5 border-b border-slate-100 pb-2 last:border-b-0">
                  <p className="font-semibold text-slate-800">{item.studentName}</p>
                  <p className="text-slate-500 truncate">{item.courseTitle}</p>
                  <span className="text-[10px] text-slate-400">{new Date(item.enrolledAt).toLocaleDateString()}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Completions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xs uppercase tracking-wider text-slate-500">Recent Course Graduations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentActivity.completions.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No recent completions recorded.</p>
            ) : (
              recentActivity.completions.slice(0, 5).map((item) => (
                <div key={item.id} className="text-xs space-y-0.5 border-b border-slate-100 pb-2 last:border-b-0">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-800">{item.studentName}</p>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  <p className="text-slate-500 truncate">{item.courseTitle}</p>
                  <span className="text-[10px] text-slate-400">{new Date(item.completedAt).toLocaleDateString()}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Assessment Evaluations */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xs uppercase tracking-wider text-slate-500">Recent Assessment Results</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentActivity.assessments.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No recent assessment attempts evaluated.</p>
            ) : (
              recentActivity.assessments.slice(0, 5).map((item) => (
                <div key={item.id} className="text-xs space-y-0.5 border-b border-slate-100 pb-2 last:border-b-0">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-800">{item.studentName}</p>
                    <Badge variant={item.percentage >= 70 ? 'success' : 'danger'} size="sm">
                      {item.percentage}%
                    </Badge>
                  </div>
                  <p className="text-slate-500 truncate">{item.quizTitle}</p>
                  <span className="text-[10px] text-slate-400">{new Date(item.submittedAt).toLocaleDateString()}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
