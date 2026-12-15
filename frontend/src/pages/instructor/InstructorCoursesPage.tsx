import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { extractApiList, makeKeyboardClickableProps } from '../../utils/apiParsers';
import { Course, CourseApprovalStatus, PublicationStatus } from '../../types/lms';
import {
  Card,
  CardContent,
  Button,
  Badge,
  Alert,
  Input,
  Select,
  LoadingSpinner,
  EmptyState,
  Modal,
} from '../../components/ui';
import {
  BookOpen,
  PlusCircle,
  Search,
  Users,
  Award,
  Layers,
  Edit,
  Eye,
  Trash2,
  Archive,
  Send,
  EyeOff,
  AlertTriangle,
} from 'lucide-react';

interface ConfirmationAction {
  type: 'PUBLISH' | 'UNPUBLISH' | 'ARCHIVE' | 'DELETE' | 'SUBMIT_APPROVAL';
  course: Course;
}

export const InstructorCoursesPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PublicationStatus>('ALL');
  const [approvalFilter, setApprovalFilter] = useState<'ALL' | CourseApprovalStatus>('ALL');
  const [sortBy, setSortBy] = useState<'TITLE' | 'ENROLLED' | 'MODULES'>('TITLE');

  // Confirmation modal state
  const [confirmModal, setConfirmModal] = useState<ConfirmationAction | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (approvalFilter !== 'ALL') params.approvalStatus = approvalFilter;

      const queryString = new URLSearchParams(params).toString();
      const url = `/api/v1/instructor/courses${queryString ? `?${queryString}` : ''}`;

      const res = await api.get<any>(url);
      const list: Course[] = extractApiList<Course>(res, ['items', 'courses']);

      setCourses(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch assigned courses.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, approvalFilter]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const handleActionConfirm = async () => {
    if (!confirmModal) return;
    const { type, course } = confirmModal;
    setActionLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      if (type === 'PUBLISH') {
        await api.post(`/api/v1/courses/${course.id}/publish`);
        setSuccessMessage(`Course "${course.title}" has been successfully published.`);
      } else if (type === 'SUBMIT_APPROVAL') {
        await api.post(`/api/v1/courses/${course.id}/submit-for-approval`);
        setSuccessMessage(`Course "${course.title}" submitted for administrator approval.`);
      } else if (type === 'UNPUBLISH') {
        await api.post(`/api/v1/courses/${course.id}/unpublish`);
        setSuccessMessage(`Course "${course.title}" has been returned to draft status.`);
      } else if (type === 'ARCHIVE') {
        await api.post(`/api/v1/courses/${course.id}/archive`);
        setSuccessMessage(`Course "${course.title}" has been archived.`);
      } else if (type === 'DELETE') {
        await api.delete(`/api/v1/courses/${course.id}`);
        setSuccessMessage(`Course "${course.title}" and its syllabus have been permanently removed.`);
      }

      setConfirmModal(null);
      await fetchCourses();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : `Failed to execute ${type.toLowerCase()} action.`);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Assigned Courses</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Author curriculum content, organize modules, and manage course publication lifecycles.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => navigate('/instructor/courses/new')}
          className="gap-2 self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          Create New Course
        </Button>
      </div>

      {successMessage && (
        <Alert variant="success" title="Success">
          {successMessage}
        </Alert>
      )}

      {error && (
        <Alert variant="danger" title="Error">
          {error}
        </Alert>
      )}

      {/* Filter and Search Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="w-full md:w-96">
            <Input
              type="text"
              placeholder="Search courses by title or keyword..."
              aria-label="Search assigned courses"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
              {(['ALL', 'DRAFT', 'PUBLISHED', 'ARCHIVED'] as const).map((status) => (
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
                  {status === 'ALL' ? 'All Courses' : status}
                </button>
              ))}
            </div>
            <div className="w-40">
              <Select
                aria-label="Filter by approval status"
                value={approvalFilter}
                onChange={(e) => setApprovalFilter(e.target.value as 'ALL' | CourseApprovalStatus)}
                options={[
                  { value: 'ALL', label: 'All Review States' },
                  { value: 'NONE', label: 'Not Submitted' },
                  { value: 'PENDING_REVIEW', label: 'Pending Approval' },
                  { value: 'CHANGES_REQUESTED', label: 'Revision Required' },
                  { value: 'REJECTED', label: 'Rejected' },
                  { value: 'APPROVED', label: 'Approved' },
                ]}
              />
            </div>
            <div className="w-40">
              <Select
                aria-label="Sort courses"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'TITLE' | 'ENROLLED' | 'MODULES')}
                options={[
                  { value: 'TITLE', label: 'Sort: Title (A-Z)' },
                  { value: 'ENROLLED', label: 'Sort: Most Enrolled' },
                  { value: 'MODULES', label: 'Sort: Most Modules' },
                ]}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Courses List */}
      {loading ? (
        <LoadingSpinner size="lg" message="Loading assigned courses..." className="py-20" />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-10 h-10 text-slate-400" />}
          title="No Courses Found"
          description={
            search || statusFilter !== 'ALL'
              ? 'No courses matched your current filter criteria. Try clearing filters.'
              : 'You do not have any courses assigned to your instructor account yet.'
          }
          actionLabel="Create New Course"
          onAction={() => navigate('/instructor/courses/new')}
        />
      ) : (
        <div className="space-y-4">
          {[...courses]
            .sort((a, b) => {
              if (sortBy === 'ENROLLED') {
                return (b._count?.enrollments ?? 0) - (a._count?.enrollments ?? 0);
              }
              if (sortBy === 'MODULES') {
                return (b._count?.modules ?? b.modules?.length ?? 0) - (a._count?.modules ?? a.modules?.length ?? 0);
              }
              return a.title.localeCompare(b.title);
            })
            .map((course) => {
            const modulesCount = course._count?.modules ?? course.modules?.length ?? 0;
            const quizzesCount = course._count?.quizzes ?? course.quizzes?.length ?? 0;
            const enrollmentsCount = course._count?.enrollments ?? 0;

            return (
              <Card key={course.id} className="overflow-hidden hover:border-slate-300 transition-all">
                <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  {/* Course Info */}
                  <div className="space-y-2 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          course.publicationStatus === 'PUBLISHED'
                            ? 'success'
                            : course.publicationStatus === 'DRAFT'
                            ? 'warning'
                            : 'outline'
                        }
                        size="sm"
                      >
                        {course.publicationStatus}
                      </Badge>
                      {course.approvalStatus && course.approvalStatus !== 'NONE' && (
                        <Badge
                          variant={
                            course.approvalStatus === 'APPROVED'
                              ? 'success'
                              : course.approvalStatus === 'PENDING_REVIEW'
                              ? 'info'
                              : 'danger'
                          }
                          size="sm"
                        >
                          {course.approvalStatus.replace('_', ' ')}
                        </Badge>
                      )}
                      {course.difficultyLevel && (
                        <Badge variant="outline" size="sm" className="text-[10px]">
                          {course.difficultyLevel}
                        </Badge>
                      )}
                      {course.category && (
                        <Badge variant="outline" size="sm" className="text-[10px]">
                          {course.category}
                        </Badge>
                      )}
                      {course.version && (
                        <Badge variant="outline" size="sm" className="font-mono text-[10px]">
                          v{course.version}
                        </Badge>
                      )}
                      {course.programme && (
                        <Badge variant="outline" size="sm" className="text-slate-600 font-mono text-[10px]">
                          {course.programme.title}
                        </Badge>
                      )}
                    </div>

                    <div
                      {...makeKeyboardClickableProps(
                        () => navigate(`/instructor/courses/${course.id}/curriculum`),
                        `Open curriculum for ${course.title}`
                      )}
                      className="cursor-pointer rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 space-y-1.5"
                    >
                      <h2 className="text-lg font-bold text-slate-900 hover:text-sky-700 leading-snug">
                        {course.title}
                      </h2>

                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {course.description}
                      </p>
                    </div>

                    {course.reviewFeedback && (course.approvalStatus === 'CHANGES_REQUESTED' || course.approvalStatus === 'REJECTED') && (
                      <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                        <strong>Admin Feedback:</strong> {course.reviewFeedback}
                      </p>
                    )}

                    {/* Metadata Counters */}
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1 tabular-nums">
                      <span className="flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-semibold text-slate-800">{modulesCount}</span>{' '}
                        {modulesCount === 1 ? 'Module' : 'Modules'}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-purple-500" />
                        <span className="font-semibold text-slate-800">{quizzesCount}</span>{' '}
                        {quizzesCount === 1 ? 'Quiz' : 'Quizzes'}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-sky-500" />
                        <span className="font-semibold text-slate-800">{enrollmentsCount}</span>{' '}
                        {enrollmentsCount === 1 ? 'Enrolled Learner' : 'Enrolled Learners'}
                      </span>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-wrap lg:flex-col items-stretch justify-end gap-2 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="primary"
                        size="xs"
                        onClick={() => navigate(`/instructor/courses/${course.id}/curriculum`)}
                        className="gap-1.5 font-semibold"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        Manage Curriculum
                      </Button>

                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => navigate(`/instructor/courses/${course.id}/preview`)}
                        className="gap-1"
                        title="Preview Course Details & Curriculum"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" />
                        Preview
                      </Button>

                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => navigate(`/instructor/courses/${course.id}/edit`)}
                        className="gap-1"
                        title="Edit Course Metadata"
                      >
                        <Edit className="w-3.5 h-3.5 text-slate-500" />
                        Edit
                      </Button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => navigate(`/instructor/courses/${course.id}/students`)}
                        className="text-slate-600 hover:text-slate-900"
                        title="View Roster"
                      >
                        Roster
                      </Button>

                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => navigate(`/instructor/courses/${course.id}/progress`)}
                        className="text-slate-600 hover:text-slate-900"
                        title="Student Progress Overview"
                      >
                        Progress
                      </Button>

                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => navigate(`/instructor/courses/${course.id}/hub`)}
                        className="text-sky-700 hover:text-sky-900 font-semibold"
                        title="Assignments, Rubrics, Discussions & Training Sessions"
                      >
                        Teaching Hub
                      </Button>

                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => navigate(`/instructor/courses/${course.id}/quizzes`)}
                        className="text-slate-600 hover:text-slate-900"
                        title="Course Quizzes"
                      >
                        Quizzes
                      </Button>

                      {/* Publication & Approval Actions */}
                      {course.publicationStatus === 'DRAFT' && course.approvalStatus !== 'PENDING_REVIEW' && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setConfirmModal({ type: 'SUBMIT_APPROVAL', course })}
                          className="text-indigo-700 hover:bg-indigo-50 font-semibold"
                          title="Submit for Administrator Approval"
                        >
                          <Send className="w-3 h-3 mr-1" />
                          {course.approvalStatus === 'CHANGES_REQUESTED' || course.approvalStatus === 'REJECTED'
                            ? 'Resubmit Review'
                            : 'Submit Review'}
                        </Button>
                      )}

                      {course.publicationStatus === 'DRAFT' && course.approvalStatus === 'PENDING_REVIEW' && (
                        <span className="text-[11px] font-medium text-indigo-700 px-2 py-1 rounded bg-indigo-50">
                          Pending Admin Review
                        </span>
                      )}

                      {isAdmin && course.publicationStatus === 'DRAFT' && course.approvalStatus === 'APPROVED' && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setConfirmModal({ type: 'PUBLISH', course })}
                          className="text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                          title="Publish Approved Course"
                        >
                          <Send className="w-3 h-3 text-emerald-600 mr-1" />
                          Publish
                        </Button>
                      )}

                      {isAdmin && course.publicationStatus === 'PUBLISHED' && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setConfirmModal({ type: 'UNPUBLISH', course })}
                          className="text-amber-700 hover:bg-amber-50 hover:text-amber-800"
                          title="Unpublish to Draft"
                        >
                          <EyeOff className="w-3 h-3 text-amber-600 mr-1" />
                          Unpublish
                        </Button>
                      )}

                      {isAdmin && course.publicationStatus !== 'ARCHIVED' && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setConfirmModal({ type: 'ARCHIVE', course })}
                          className="text-slate-500 hover:bg-slate-100"
                          title="Archive Course"
                        >
                          <Archive className="w-3 h-3 mr-1" />
                          Archive
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setConfirmModal({ type: 'DELETE', course })}
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        title="Delete Course"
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

      {/* Confirmation & Destructive Action Modal */}
      {confirmModal && (
        <Modal
          isOpen={true}
          onClose={() => !actionLoading && setConfirmModal(null)}
          title={
            confirmModal.type === 'PUBLISH'
              ? 'Publish Course'
              : confirmModal.type === 'SUBMIT_APPROVAL'
              ? 'Submit Course for Administrator Review'
              : confirmModal.type === 'UNPUBLISH'
              ? 'Unpublish Course'
              : confirmModal.type === 'ARCHIVE'
              ? 'Archive Course'
              : 'Permanently Delete Course'
          }
          size="md"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmModal(null)}
                disabled={actionLoading}
              >
                Cancel
              </Button>
              <Button
                variant={confirmModal.type === 'DELETE' ? 'danger' : 'primary'}
                size="sm"
                onClick={handleActionConfirm}
                disabled={actionLoading}
              >
                {actionLoading
                  ? 'Processing...'
                  : confirmModal.type === 'PUBLISH'
                  ? 'Confirm Publication'
                  : confirmModal.type === 'SUBMIT_APPROVAL'
                  ? 'Submit for Approval'
                  : confirmModal.type === 'UNPUBLISH'
                  ? 'Confirm Unpublish'
                  : confirmModal.type === 'ARCHIVE'
                  ? 'Confirm Archive'
                  : 'Permanently Delete'}
              </Button>
            </div>
          }
        >
          <div className="space-y-3 py-2">
            {confirmModal.type === 'DELETE' ? (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-bold text-rose-900">
                    Warning: Irreversible Destructive Action
                  </p>
                  <p className="text-xs text-rose-700 leading-relaxed">
                    Deleting <strong>"{confirmModal.course.title}"</strong> will permanently delete all associated modules, lessons, learning resources, quizzes, and learner enrollment records.
                  </p>
                </div>
              </div>
            ) : confirmModal.type === 'SUBMIT_APPROVAL' ? (
              <p className="text-xs text-slate-600 leading-relaxed">
                Submitting <strong>"{confirmModal.course.title}"</strong> sends its curriculum and metadata to Platform Administrators for quality review and publication approval.
              </p>
            ) : confirmModal.type === 'PUBLISH' ? (
              <p className="text-xs text-slate-600 leading-relaxed">
                Publishing <strong>"{confirmModal.course.title}"</strong> makes it immediately visible in the student course catalogue for enrollment.
              </p>
            ) : confirmModal.type === 'UNPUBLISH' ? (
              <p className="text-xs text-slate-600 leading-relaxed">
                Unpublishing <strong>"{confirmModal.course.title}"</strong> reverts it to draft mode. New students will not be able to discover or enroll in this course.
              </p>
            ) : (
              <p className="text-xs text-slate-600 leading-relaxed">
                Archiving <strong>"{confirmModal.course.title}"</strong> will mark it as read-only and remove it from active catalogue listings.
              </p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
