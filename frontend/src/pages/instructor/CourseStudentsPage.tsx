import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { Enrollment, Course, EnrollmentStatus } from '../../types/lms';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { StudentReportModal } from './StudentReportModal';
import {
  Users,
  ArrowLeft,
  Search,
  TrendingUp,
  ChevronRight,
  Megaphone,
  Send,
} from 'lucide-react';

export const CourseStudentsPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();

  const [course, setCourse] = useState<Course | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | EnrollmentStatus>('ALL');
  const [reportStudentId, setReportStudentId] = useState<string | null>(null);

  // Course Announcement Broadcast State
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementContent, setAnnouncementContent] = useState('');
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastFeedback, setBroadcastFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchData = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch course details
      const cRes = await api.get<any>(`/api/v1/courses/${courseId}`);
      const cData: Course = cRes?.course || cRes?.data?.course || cRes?.data || cRes;
      setCourse(cData);

      // 2. Fetch enrollments
      const eRes = await api.get<any>(`/api/v1/courses/${courseId}/enrollments`);
      const eList: Enrollment[] = Array.isArray(eRes)
        ? eRes
        : eRes?.enrollments || eRes?.data?.enrollments || eRes?.data || [];
      setEnrollments(eList);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch enrolled learners.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading enrolled student roster..." className="py-24" />;
  }

  const handleBroadcastAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId || !announcementTitle.trim() || !announcementContent.trim()) return;
    setBroadcasting(true);
    setBroadcastFeedback(null);
    try {
      const res = await api.post<any>(`/api/v1/courses/${courseId}/announcements`, {
        title: announcementTitle.trim(),
        content: announcementContent.trim(),
      });
      const msg = res?.message || 'Course announcement broadcast successfully to enrolled learners.';
      setBroadcastFeedback({ type: 'success', text: msg });
      setAnnouncementTitle('');
      setAnnouncementContent('');
    } catch (err: any) {
      setBroadcastFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to broadcast course announcement.',
      });
    } finally {
      setBroadcasting(false);
    }
  };

  const filteredEnrollments = enrollments.filter((item) => {
    const student = (item as any).user || (item as any).student;
    const nameMatch =
      !search.trim() ||
      student?.name?.toLowerCase().includes(search.toLowerCase()) ||
      student?.email?.toLowerCase().includes(search.toLowerCase());
    const statusMatch = statusFilter === 'ALL' || item.status === statusFilter;
    return nameMatch && statusMatch;
  });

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

          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Enrolled Learners Roster</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            View active learners registered in this course, enrolment dates, and completion status.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setBroadcastFeedback(null);
              setShowAnnouncementModal(true);
            }}
            className="gap-1.5 bg-amber-600 hover:bg-amber-700 text-white"
          >
            <Megaphone className="w-4 h-4" />
            Broadcast Announcement
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/instructor/courses/${courseId}/progress`)}
            className="gap-1.5"
          >
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            Detailed Progress
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Error">
          {error}
        </Alert>
      )}

      {/* Filter and Search Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="w-full md:w-96 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              placeholder="Search by student name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
            {(['ALL', 'ACTIVE', 'COMPLETED', 'DROPPED'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  statusFilter === status
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {status === 'ALL' ? 'All Students' : status}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Enrolled Students Table */}
      {filteredEnrollments.length === 0 ? (
        <EmptyState
          icon={<Users className="w-10 h-10 text-slate-400" />}
          title="No Learners Found"
          description={
            search || statusFilter !== 'ALL'
              ? 'No enrolled learners match the current search or status filter.'
              : 'There are currently no students enrolled in this course.'
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 uppercase tracking-wider font-semibold">
                  <th className="py-3 px-4">Learner Name</th>
                  <th className="py-3 px-4">Email Address</th>
                  <th className="py-3 px-4">Enrolled Date</th>
                  <th className="py-3 px-4">Enrollment Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEnrollments.map((enr) => {
                  const student = (enr as any).user || (enr as any).student;
                  const studentName = student?.name || 'Student';
                  const studentEmail = student?.email || 'N/A';

                  return (
                    <tr key={(enr as any).enrollmentId || enr.id || studentEmail} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {studentName}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-mono">
                        {studentEmail}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500">
                        {new Date(enr.enrolledAt).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge
                          variant={
                            enr.status === 'COMPLETED'
                              ? 'success'
                              : enr.status === 'ACTIVE'
                              ? 'info'
                              : 'danger'
                          }
                          size="sm"
                        >
                          {enr.status}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {(enr.userId || enr.user?.id) && (
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => setReportStudentId(enr.userId || enr.user!.id)}
                              className="text-slate-700"
                            >
                              Report
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => navigate(`/instructor/courses/${courseId}/progress`)}
                            className="text-sky-700 hover:text-sky-800 gap-1 font-semibold"
                          >
                            View Progress
                            <ChevronRight className="w-3 h-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Broadcast Course Announcement Modal */}
      {showAnnouncementModal && (
        <Modal
          isOpen={true}
          onClose={() => {
            setShowAnnouncementModal(false);
            setBroadcastFeedback(null);
          }}
          title={`Broadcast Announcement: ${course?.title || 'Course'}`}
          size="md"
        >
          <form onSubmit={handleBroadcastAnnouncement} className="space-y-4 py-2">
            {broadcastFeedback && (
              <Alert
                variant={broadcastFeedback.type === 'success' ? 'success' : 'danger'}
                title={broadcastFeedback.type === 'success' ? 'Announcement Sent' : 'Broadcast Error'}
              >
                {broadcastFeedback.text}
              </Alert>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">
                Announcement Title <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                placeholder="e.g. Schedule Update for Module 3 Workshop"
                value={announcementTitle}
                onChange={(e) => setAnnouncementTitle(e.target.value)}
                required
                className="text-xs"
              />
            </div>

            <Textarea
              label="Announcement Content"
              required
              rows={4}
              placeholder="Detailed announcement message broadcast to all actively enrolled students in this course..."
              value={announcementContent}
              onChange={(e) => setAnnouncementContent(e.target.value)}
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => {
                  setShowAnnouncementModal(false);
                  setBroadcastFeedback(null);
                }}
                disabled={broadcasting}
              >
                Close
              </Button>

              <Button
                variant="primary"
                size="sm"
                type="submit"
                disabled={broadcasting || !announcementTitle.trim() || !announcementContent.trim()}
                className="gap-1.5 bg-amber-600 hover:bg-amber-700 text-white"
              >
                {broadcasting ? <LoadingSpinner size="sm" /> : <Send className="w-3.5 h-3.5" />}
                Broadcast to Enrolled Learners
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {courseId && (
        <StudentReportModal
          courseId={courseId}
          studentId={reportStudentId}
          onClose={() => setReportStudentId(null)}
        />
      )}
    </div>
  );
};
