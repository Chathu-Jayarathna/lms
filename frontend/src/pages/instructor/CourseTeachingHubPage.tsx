import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import {
  AssignmentItem,
  AssignmentStatus,
  AssignmentSubmissionItem,
  AttendanceStatus,
  Course,
  CourseDiscussionItem,
  RubricItem,
  TrainingSessionItem,
  Enrollment,
} from '../../types/lms';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import {
  ArrowLeft,
  ClipboardList,
  CheckCircle,
  MessageSquare,
  Calendar,
  ListChecks,
  PlusCircle,
  Pin,
  Lock,
  Trash2,
  Send,
  FileText,
  Download,
  Award,
  ExternalLink,
} from 'lucide-react';

function sanitizeMeetingUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}
import {
  CompetencyMappingModal,
  CompetencyMappingTarget,
} from '../../components/competency/CompetencyMappingModal';

type HubTab = 'assignments' | 'rubrics' | 'discussions' | 'sessions';

export const CourseTeachingHubPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();

  const [course, setCourse] = useState<Course | null>(null);
  const [activeTab, setActiveTab] = useState<HubTab>('assignments');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [rubrics, setRubrics] = useState<RubricItem[]>([]);
  const [discussions, setDiscussions] = useState<CourseDiscussionItem[]>([]);
  const [sessions, setSessions] = useState<TrainingSessionItem[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [mappingTarget, setMappingTarget] = useState<CompetencyMappingTarget | null>(null);

  // Create Assignment Modal
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [assTitle, setAssTitle] = useState('');
  const [assInstructions, setAssInstructions] = useState('');
  const [assMaxScore, setAssMaxScore] = useState('100');
  const [assRubricId, setAssRubricId] = useState('');
  const [assStatus, setAssStatus] = useState<AssignmentStatus>('PUBLISHED');
  const [assAttachmentFileId, setAssAttachmentFileId] = useState('');
  const [assAttachmentName, setAssAttachmentName] = useState('');
  const [uploadingAssFile, setUploadingAssFile] = useState(false);
  const [savingAssignment, setSavingAssignment] = useState(false);

  // Submissions Review & Grading Modal
  const [reviewAssignment, setReviewAssignment] = useState<AssignmentItem | null>(null);
  const [submissions, setSubmissions] = useState<AssignmentSubmissionItem[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [gradingSubmission, setGradingSubmission] = useState<AssignmentSubmissionItem | null>(null);
  const [gradeScore, setGradeScore] = useState('');
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [feedbackAttachmentFileId, setFeedbackAttachmentFileId] = useState('');
  const [feedbackAttachmentName, setFeedbackAttachmentName] = useState('');
  const [uploadingFeedbackFile, setUploadingFeedbackFile] = useState(false);
  const [criterionPoints, setCriterionPoints] = useState<Record<string, number>>({});
  const [savingGrade, setSavingGrade] = useState(false);

  // Create Rubric Modal
  const [showRubricModal, setShowRubricModal] = useState(false);
  const [rubricTitle, setRubricTitle] = useState('');
  const [rubricDesc, setRubricDesc] = useState('');
  const [criteriaInputs, setCriteriaInputs] = useState<Array<{ title: string; maxPoints: string }>>([
    { title: 'Technical Accuracy', maxPoints: '50' },
    { title: 'Clarity & Structure', maxPoints: '50' },
  ]);
  const [savingRubric, setSavingRubric] = useState(false);

  // Discussions State
  const [threadTitle, setThreadTitle] = useState('');
  const [threadContent, setThreadContent] = useState('');
  const [replyContentMap, setReplyContentMap] = useState<Record<string, string>>({});
  const [postingThread, setPostingThread] = useState(false);

  // Training Sessions & Attendance State
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [sessTitle, setSessTitle] = useState('');
  const [sessStart, setSessStart] = useState('');
  const [sessEnd, setSessEnd] = useState('');
  const [sessLink, setSessLink] = useState('');
  const [sessLocation, setSessLocation] = useState('');
  const [savingSession, setSavingSession] = useState(false);

  const [attendanceSession, setAttendanceSession] = useState<TrainingSessionItem | null>(null);
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, AttendanceStatus>>({});
  const [savingAttendance, setSavingAttendance] = useState(false);

  const fetchHubData = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const [cRes, aRes, rRes, dRes, sRes, eRes] = await Promise.all([
        api.get<any>(`/api/v1/courses/${courseId}`),
        api.get<any>(`/api/v1/courses/${courseId}/assignments`),
        api.get<any>(`/api/v1/courses/${courseId}/rubrics`),
        api.get<any>(`/api/v1/courses/${courseId}/discussions`),
        api.get<any>(`/api/v1/courses/${courseId}/sessions`),
        api.get<any>(`/api/v1/courses/${courseId}/enrollments`),
      ]);
      setCourse(cRes?.course || cRes?.data?.course || cRes?.data || cRes);
      setAssignments(aRes?.assignments || aRes?.data?.assignments || []);
      setRubrics(rRes?.rubrics || rRes?.data?.rubrics || []);
      setDiscussions(dRes?.discussions || dRes?.data?.discussions || []);
      setSessions(sRes?.sessions || sRes?.data?.sessions || []);
      const enrList: Enrollment[] = Array.isArray(eRes)
        ? eRes
        : eRes?.enrollments || eRes?.data?.enrollments || [];
      setEnrollments(enrList.filter((e) => e.status !== 'DROPPED'));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load trainer course hub.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void fetchHubData();
  }, [fetchHubData]);

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    setSavingAssignment(true);
    setError(null);
    try {
      await api.post(`/api/v1/courses/${courseId}/assignments`, {
        title: assTitle.trim(),
        instructions: assInstructions.trim(),
        maxScore: Math.max(1, parseInt(assMaxScore, 10) || 100),
        rubricId: assRubricId || null,
        status: assStatus,
        allowFileSubmission: true,
        ...(assAttachmentFileId ? { attachmentFileId: assAttachmentFileId, attachmentName: assAttachmentName } : {}),
      });
      setShowAssignmentModal(false);
      setAssTitle('');
      setAssInstructions('');
      setAssRubricId('');
      setAssAttachmentFileId('');
      setAssAttachmentName('');
      setSuccessMsg('Assignment created cleanly.');
      await fetchHubData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create assignment.');
    } finally {
      setSavingAssignment(false);
    }
  };

  const openReviewModal = async (assignment: AssignmentItem) => {
    setReviewAssignment(assignment);
    setLoadingSubs(true);
    setGradingSubmission(null);
    try {
      const res = await api.get<any>(`/api/v1/instructor/assignments/${assignment.id}/submissions`);
      setSubmissions(res?.submissions || res?.data?.submissions || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load assignment submissions.');
    } finally {
      setLoadingSubs(false);
    }
  };

  const openGradeForm = (sub: AssignmentSubmissionItem) => {
    setGradingSubmission(sub);
    setGradeScore(sub.score !== null && sub.score !== undefined ? String(sub.score) : '');
    setGradeFeedback(sub.feedback || '');
    setFeedbackAttachmentFileId(sub.feedbackAttachmentFileId || '');
    setFeedbackAttachmentName(sub.feedbackAttachmentFileId ? 'Attached feedback file' : '');
    const initialPoints: Record<string, number> = {};
    if (reviewAssignment?.rubric?.criteria) {
      for (const c of reviewAssignment.rubric.criteria) {
        const existing = sub.rubricScores?.find((r) => r.criterionId === c.id);
        initialPoints[c.id] = existing ? existing.pointsAwarded : c.maxPoints;
      }
    }
    setCriterionPoints(initialPoints);
  };

  const handleDownloadSubmissionAttachment = async (fileId: string) => {
    try {
      const res = await api.post<any>(`/api/v1/uploads/files/${fileId}/signed-url`);
      const signedUrl = res?.signedUrl || res?.data?.signedUrl;
      if (signedUrl) {
        window.open(signedUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to authorize submission download.');
    }
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSubmission || !reviewAssignment) return;
    setSavingGrade(true);
    try {
      const rubricEntries = reviewAssignment.rubric?.criteria?.map((c) => ({
        criterionId: c.id,
        title: c.title,
        pointsAwarded: Number(criterionPoints[c.id] ?? 0),
      }));
      const computedScore =
        gradeScore.trim() !== ''
          ? Number(gradeScore)
          : rubricEntries?.reduce((sum, r) => sum + r.pointsAwarded, 0);

      await api.patch(`/api/v1/instructor/submissions/${gradingSubmission.id}/grade`, {
        score: computedScore,
        rubricScores: rubricEntries,
        feedback: gradeFeedback.trim(),
        ...(feedbackAttachmentFileId ? { feedbackAttachmentFileId } : {}),
        status: 'GRADED',
      });
      setSuccessMsg('Submission graded and student notified.');
      setGradingSubmission(null);
      await openReviewModal(reviewAssignment);
      await fetchHubData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit grade.');
    } finally {
      setSavingGrade(false);
    }
  };

  const handleCreateRubric = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    setSavingRubric(true);
    try {
      await api.post(`/api/v1/courses/${courseId}/rubrics`, {
        title: rubricTitle.trim(),
        description: rubricDesc.trim() || undefined,
        criteria: criteriaInputs
          .filter((c) => c.title.trim())
          .map((c) => ({ title: c.title.trim(), maxPoints: Math.max(1, parseInt(c.maxPoints, 10) || 10) })),
      });
      setShowRubricModal(false);
      setRubricTitle('');
      setRubricDesc('');
      setSuccessMsg('Grading rubric saved.');
      await fetchHubData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create rubric.');
    } finally {
      setSavingRubric(false);
    }
  };

  const handlePostDiscussion = async (e: React.FormEvent, parentId?: string) => {
    e.preventDefault();
    if (!courseId) return;
    const content = parentId ? replyContentMap[parentId]?.trim() : threadContent.trim();
    if (!content) return;
    setPostingThread(true);
    try {
      await api.post(`/api/v1/courses/${courseId}/discussions`, {
        title: parentId ? undefined : threadTitle.trim() || 'Trainer Discussion',
        content,
        parentId: parentId || null,
      });
      if (parentId) {
        setReplyContentMap((prev) => ({ ...prev, [parentId]: '' }));
      } else {
        setThreadTitle('');
        setThreadContent('');
      }
      await fetchHubData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to publish discussion post.');
    } finally {
      setPostingThread(false);
    }
  };

  const handleModerateDiscussion = async (
    discussionId: string,
    patch: { isPinned?: boolean; isResolved?: boolean; isLocked?: boolean }
  ) => {
    if (!courseId) return;
    try {
      await api.patch(`/api/v1/courses/${courseId}/discussions/${discussionId}/moderate`, patch);
      await fetchHubData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to moderate thread.');
    }
  };

  const handleDeleteDiscussion = async (discussionId: string) => {
    if (!courseId) return;
    try {
      await api.delete(`/api/v1/courses/${courseId}/discussions/${discussionId}`);
      await fetchHubData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete post.');
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId || !sessStart || !sessEnd) return;
    setSavingSession(true);
    try {
      await api.post(`/api/v1/courses/${courseId}/sessions`, {
        title: sessTitle.trim(),
        scheduledStart: new Date(sessStart).toISOString(),
        scheduledEnd: new Date(sessEnd).toISOString(),
        meetingLink: sessLink.trim() || null,
        location: sessLocation.trim() || null,
      });
      setShowSessionModal(false);
      setSessTitle('');
      setSessStart('');
      setSessEnd('');
      setSessLink('');
      setSessLocation('');
      setSuccessMsg('Training session scheduled.');
      await fetchHubData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to schedule session.');
    } finally {
      setSavingSession(false);
    }
  };

  const openAttendanceModal = (session: TrainingSessionItem) => {
    setAttendanceSession(session);
    const initial: Record<string, AttendanceStatus> = {};
    for (const enr of enrollments) {
      const uid = enr.userId || enr.user?.id;
      if (!uid) continue;
      const existing = session.attendanceRecords?.find((r) => r.studentId === uid);
      initial[uid] = existing?.status || 'PRESENT';
    }
    setAttendanceDraft(initial);
  };

  const handleSaveAttendance = async () => {
    if (!courseId || !attendanceSession) return;
    setSavingAttendance(true);
    try {
      const records = Object.entries(attendanceDraft).map(([studentId, status]) => ({
        studentId,
        status,
      }));
      await api.put(`/api/v1/courses/${courseId}/sessions/${attendanceSession.id}/attendance`, {
        records,
      });
      setAttendanceSession(null);
      setSuccessMsg('Session attendance recorded.');
      await fetchHubData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to record attendance.');
    } finally {
      setSavingAttendance(false);
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading trainer course teaching hub..." className="py-24" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <Button
            variant="ghost"
            size="xs"
            icon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={() => navigate('/instructor/courses')}
            className="mb-1 text-slate-500"
          >
            Back to Assigned Courses
          </Button>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            {course?.title || 'Course'} — Teaching Hub
          </h1>
          <p className="text-xs text-slate-500">
            Manage assignments, grading rubrics, student submissions, course discussions, and training schedules.
          </p>
        </div>
      </div>

      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {successMsg && (
        <Alert variant="success" onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}

      {/* Hub Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: 'assignments', label: `Assignments (${assignments.length})`, icon: ClipboardList },
            { id: 'rubrics', label: `Rubrics (${rubrics.length})`, icon: ListChecks },
            { id: 'discussions', label: `Discussions (${discussions.length})`, icon: MessageSquare },
            { id: 'sessions', label: `Schedules & Attendance (${sessions.length})`, icon: Calendar },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="primary"
              size="sm"
              icon={<PlusCircle className="w-4 h-4" />}
              onClick={() => setShowAssignmentModal(true)}
            >
              Create Assignment
            </Button>
          </div>
          {assignments.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="w-10 h-10 text-slate-400" />}
              title="No Assignments Yet"
              description="Create coursework assignments with optional grading rubrics for enrolled learners."
              actionLabel="Create Assignment"
              onAction={() => setShowAssignmentModal(true)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {assignments.map((ass) => (
                <Card key={ass.id} className="border-slate-200">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <Badge variant={ass.status === 'PUBLISHED' ? 'success' : 'warning'} size="sm">
                        {ass.status}
                      </Badge>
                      <span className="text-xs font-bold text-slate-600 tabular-nums">
                        Max {ass.maxScore} pts
                      </span>
                    </div>
                    <CardTitle className="text-base mt-1">{ass.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <p className="text-slate-600 line-clamp-2">{ass.instructions}</p>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
                      <span className="text-slate-500">
                        Pending review: <strong>{ass.pendingReviewCount ?? 0}</strong>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() =>
                            setMappingTarget({
                              label: `Assignment: ${ass.title}`,
                              assignmentId: ass.id,
                            })
                          }
                          className="gap-1 text-sky-700 border-sky-200 hover:bg-sky-50"
                        >
                          <Award className="w-3.5 h-3.5" />
                          Skills
                        </Button>
                        <Button variant="secondary" size="xs" onClick={() => void openReviewModal(ass)}>
                          Review Submissions
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RUBRICS */}
      {activeTab === 'rubrics' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="primary"
              size="sm"
              icon={<PlusCircle className="w-4 h-4" />}
              onClick={() => setShowRubricModal(true)}
            >
              New Rubric
            </Button>
          </div>
          {rubrics.length === 0 ? (
            <EmptyState
              icon={<ListChecks className="w-10 h-10 text-slate-400" />}
              title="No Grading Rubrics"
              description="Define structured grading criteria to evaluate assignments fairly and transparently."
              actionLabel="Create Rubric"
              onAction={() => setShowRubricModal(true)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rubrics.map((r) => (
                <Card key={r.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base">{r.title}</CardTitle>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() =>
                            setMappingTarget({
                              label: `Rubric: ${r.title}`,
                              rubricId: r.id,
                            })
                          }
                          className="gap-1 text-sky-700 border-sky-200 hover:bg-sky-50"
                        >
                          <Award className="w-3.5 h-3.5" />
                          Map Skills
                        </Button>
                        <Badge variant="info" size="sm">
                          {r.maxScore} pts
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    {r.criteria.map((c) => (
                      <div key={c.id} className="flex items-center justify-between p-2 rounded bg-slate-50 gap-2">
                        <span className="font-medium text-slate-800">{c.title}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-bold text-slate-600">{c.maxPoints} pts</span>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() =>
                              setMappingTarget({
                                label: `Criterion: ${c.title}`,
                                rubricCriterionId: c.id,
                              })
                            }
                            title="Map criterion to employability competency"
                          >
                            <Award className="w-3.5 h-3.5 text-sky-600" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DISCUSSIONS */}
      {activeTab === 'discussions' && (
        <div className="space-y-5">
          <Card>
            <CardContent className="p-4">
              <form onSubmit={(e) => void handlePostDiscussion(e)} className="space-y-3">
                <Input
                  placeholder="Discussion topic title..."
                  value={threadTitle}
                  onChange={(e) => setThreadTitle(e.target.value)}
                />
                <Textarea
                  placeholder="Start a course discussion, share guidance, or prompt learner reflection..."
                  rows={2}
                  value={threadContent}
                  onChange={(e) => setThreadContent(e.target.value)}
                  required
                />
                <div className="flex justify-end">
                  <Button type="submit" size="xs" isLoading={postingThread} icon={<Send className="w-3.5 h-3.5" />}>
                    Post Thread
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-4">
            {discussions.map((thread) => (
              <Card key={thread.id} className="border-slate-200">
                <CardContent className="p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{thread.title || 'Discussion'}</span>
                        {thread.isPinned && <Badge variant="warning" size="sm">Pinned</Badge>}
                        {thread.isResolved && <Badge variant="success" size="sm">Resolved</Badge>}
                        {thread.isLocked && <Badge variant="outline" size="sm">Locked</Badge>}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        By {thread.author.name} ({thread.author.role})
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="xs"
                        icon={<Pin className="w-3.5 h-3.5" />}
                        onClick={() => void handleModerateDiscussion(thread.id, { isPinned: !thread.isPinned })}
                      >
                        {thread.isPinned ? 'Unpin' : 'Pin'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        icon={<CheckCircle className="w-3.5 h-3.5" />}
                        onClick={() => void handleModerateDiscussion(thread.id, { isResolved: !thread.isResolved })}
                      >
                        {thread.isResolved ? 'Reopen' : 'Resolve'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        icon={<Lock className="w-3.5 h-3.5" />}
                        onClick={() => void handleModerateDiscussion(thread.id, { isLocked: !thread.isLocked })}
                      >
                        {thread.isLocked ? 'Unlock' : 'Lock'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                        onClick={() => void handleDeleteDiscussion(thread.id)}
                      />
                    </div>
                  </div>
                  <p className="text-slate-700 whitespace-pre-line">{thread.content}</p>

                  {thread.replies && thread.replies.length > 0 && (
                    <div className="pl-4 border-l-2 border-slate-200 space-y-2">
                      {thread.replies.map((rep) => (
                        <div key={rep.id} className="p-2 rounded bg-slate-50">
                          <span className="font-semibold text-slate-900">{rep.author.name}: </span>
                          <span className="text-slate-700">{rep.content}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={(e) => void handlePostDiscussion(e, thread.id)} className="flex gap-2 pt-1">
                    <Input
                      placeholder="Write a trainer reply..."
                      value={replyContentMap[thread.id] || ''}
                      onChange={(e) =>
                        setReplyContentMap((prev) => ({ ...prev, [thread.id]: e.target.value }))
                      }
                    />
                    <Button type="submit" variant="outline" size="xs">
                      Reply
                    </Button>
                  </form>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: SESSIONS & ATTENDANCE */}
      {activeTab === 'sessions' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="primary"
              size="sm"
              icon={<PlusCircle className="w-4 h-4" />}
              onClick={() => setShowSessionModal(true)}
            >
              Schedule Training Session
            </Button>
          </div>
          {sessions.length === 0 ? (
            <EmptyState
              icon={<Calendar className="w-10 h-10 text-slate-400" />}
              title="No Training Sessions Scheduled"
              description="Schedule live workshops or cohort check-ins and track learner attendance."
              actionLabel="Schedule Session"
              onAction={() => setShowSessionModal(true)}
            />
          ) : (
            <div className="space-y-3">
              {sessions.map((sess) => {
                const safeMeetingUrl = sanitizeMeetingUrl(sess.meetingLink);
                return (
                <Card key={sess.id}>
                  <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-sm text-slate-900">{sess.title}</p>
                      <p className="text-slate-500 mt-0.5">
                        {new Date(sess.scheduledStart).toLocaleString()} — {new Date(sess.scheduledEnd).toLocaleTimeString()}
                        {sess.location ? ` · ${sess.location}` : ''}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 mt-1 text-slate-500">
                        <span>
                          Recorded attendance: <strong>{sess.attendanceRecords?.length ?? 0}</strong> learners
                        </span>
                        {safeMeetingUrl && (
                          <a
                            href={safeMeetingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-sky-600 hover:text-sky-700 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Join Online Session
                          </a>
                        )}
                      </div>
                    </div>
                    <Button variant="secondary" size="xs" onClick={() => openAttendanceModal(sess)}>
                      Take Attendance
                    </Button>
                  </CardContent>
                </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CREATE ASSIGNMENT MODAL */}
      {showAssignmentModal && (
        <Modal isOpen={true} onClose={() => setShowAssignmentModal(false)} title="Create Course Assignment" size="md">
          <form onSubmit={handleCreateAssignment} className="space-y-4 py-2">
            <Input
              label="Assignment Title"
              value={assTitle}
              onChange={(e) => setAssTitle(e.target.value)}
              required
              placeholder="e.g. Portfolio Cover Letter Submission"
            />
            <Textarea
              label="Instructions"
              rows={4}
              value={assInstructions}
              onChange={(e) => setAssInstructions(e.target.value)}
              required
              placeholder="Explain deliverables and evaluation expectations..."
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Max Score"
                type="number"
                value={assMaxScore}
                onChange={(e) => setAssMaxScore(e.target.value)}
                required
              />
              <Select
                label="Status"
                value={assStatus}
                onChange={(e) => setAssStatus(e.target.value as AssignmentStatus)}
                options={[
                  { value: 'PUBLISHED', label: 'Published (Open to Students)' },
                  { value: 'DRAFT', label: 'Draft' },
                ]}
              />
            </div>
            {rubrics.length > 0 && (
              <Select
                label="Attach Grading Rubric (Optional)"
                value={assRubricId}
                onChange={(e) => setAssRubricId(e.target.value)}
                options={[
                  { value: '', label: 'None (Numeric score only)' },
                  ...rubrics.map((r) => ({ value: r.id, label: `${r.title} (${r.maxScore} pts)` })),
                ]}
              />
            )}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-700">Assignment Brief / Dataset Attachment (Optional)</p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                  <FileText className="w-3.5 h-3.5 text-sky-600" />
                  <span>{uploadingAssFile ? 'Uploading...' : assAttachmentName || 'Attach Assignment File'}</span>
                  <input
                    type="file"
                    className="hidden"
                    disabled={uploadingAssFile}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file || !courseId) return;
                      setUploadingAssFile(true);
                      setError(null);
                      try {
                        const fd = new FormData();
                        fd.append('file', file);
                        fd.append('courseId', courseId);
                        fd.append('category', 'ASSIGNMENT_ATTACHMENT');
                        const upRes = await api.postFormData<any>('/api/v1/uploads/materials', fd);
                        const fileData = upRes?.file || upRes?.data?.file || upRes?.data || upRes;
                        setAssAttachmentFileId(fileData?.fileId || '');
                        setAssAttachmentName(fileData?.originalName || file.name);
                      } catch (err: unknown) {
                        setError(err instanceof Error ? err.message : 'Failed to upload assignment attachment.');
                      } finally {
                        setUploadingAssFile(false);
                      }
                    }}
                  />
                </label>
                {assAttachmentFileId && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setAssAttachmentFileId('');
                      setAssAttachmentName('');
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" type="button" size="sm" onClick={() => setShowAssignmentModal(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" size="sm" isLoading={savingAssignment}>
                Save Assignment
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* REVIEW & GRADE SUBMISSIONS MODAL */}
      {reviewAssignment && (
        <Modal
          isOpen={true}
          onClose={() => {
            setReviewAssignment(null);
            setGradingSubmission(null);
          }}
          title={`Submissions: ${reviewAssignment.title}`}
          size="lg"
        >
          <div className="space-y-4 py-2 max-h-[75vh] overflow-y-auto">
            {loadingSubs ? (
              <LoadingSpinner size="md" message="Loading student submissions..." className="py-10" />
            ) : gradingSubmission ? (
              <form onSubmit={handleSaveGrade} className="space-y-4">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <p className="font-bold text-slate-900">
                    Student: {gradingSubmission.student?.name} ({gradingSubmission.student?.email})
                  </p>
                  {gradingSubmission.submissionText && (
                    <p className="text-slate-700 whitespace-pre-line">{gradingSubmission.submissionText}</p>
                  )}
                  {gradingSubmission.attachmentFileId && (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      icon={<Download className="w-3.5 h-3.5" />}
                      onClick={() => void handleDownloadSubmissionAttachment(gradingSubmission.attachmentFileId!)}
                    >
                      Download Submitted Attachment
                    </Button>
                  )}
                </div>

                {reviewAssignment.rubric?.criteria && reviewAssignment.rubric.criteria.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-700 uppercase">Rubric Scoring</p>
                    {reviewAssignment.rubric.criteria.map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-3 p-2 rounded border border-slate-200 text-xs">
                        <span>{c.title} (max {c.maxPoints})</span>
                        <input
                          type="number"
                          min={0}
                          max={c.maxPoints}
                          value={criterionPoints[c.id] ?? 0}
                          onChange={(e) =>
                            setCriterionPoints((prev) => ({
                              ...prev,
                              [c.id]: Number(e.target.value),
                            }))
                          }
                          className="w-20 rounded border border-slate-300 px-2 py-1 text-right"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <Input
                  label={`Score (out of ${reviewAssignment.maxScore})`}
                  type="number"
                  min={0}
                  max={reviewAssignment.maxScore}
                  value={gradeScore}
                  onChange={(e) => setGradeScore(e.target.value)}
                  placeholder="Leave blank to sum rubric criteria"
                />

                <Textarea
                  label="Trainer Feedback"
                  rows={3}
                  value={gradeFeedback}
                  onChange={(e) => setGradeFeedback(e.target.value)}
                  placeholder="Constructive assessment feedback visible to the student..."
                />

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700">Annotated Feedback Attachment (Private to Student)</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                      <FileText className="w-3.5 h-3.5 text-sky-600" />
                      <span>
                        {uploadingFeedbackFile
                          ? 'Uploading...'
                          : feedbackAttachmentName || 'Attach Annotated Feedback File'}
                      </span>
                      <input
                        type="file"
                        className="hidden"
                        disabled={uploadingFeedbackFile}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file || !courseId || !gradingSubmission) return;
                          setUploadingFeedbackFile(true);
                          setError(null);
                          try {
                            const fd = new FormData();
                            fd.append('file', file);
                            fd.append('courseId', courseId);
                            fd.append('submissionId', gradingSubmission.id);
                            fd.append('recipientUserId', gradingSubmission.studentId);
                            const upRes = await api.postFormData<any>('/api/v1/uploads/feedback', fd);
                            const fileData = upRes?.file || upRes?.data?.file || upRes?.data || upRes;
                            setFeedbackAttachmentFileId(fileData?.fileId || '');
                            setFeedbackAttachmentName(fileData?.originalName || file.name);
                          } catch (err: unknown) {
                            setError(err instanceof Error ? err.message : 'Failed to upload feedback attachment.');
                          } finally {
                            setUploadingFeedbackFile(false);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setGradingSubmission(null)}>
                    Back to Submissions
                  </Button>
                  <Button type="submit" variant="primary" size="sm" isLoading={savingGrade}>
                    Save Grade & Feedback
                  </Button>
                </div>
              </form>
            ) : submissions.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">No student submissions yet.</p>
            ) : (
              <div className="space-y-2">
                {submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">{sub.student?.name}</p>
                      <p className="text-slate-500 truncate">{sub.submissionText || 'Attached deliverable'}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={sub.status === 'GRADED' ? 'success' : 'warning'} size="sm">
                        {sub.status}
                      </Badge>
                      {sub.score !== null && sub.score !== undefined && (
                        <span className="font-bold text-slate-900 tabular-nums">
                          {sub.score}/{reviewAssignment.maxScore}
                        </span>
                      )}
                      <Button variant="primary" size="xs" icon={<FileText className="w-3 h-3" />} onClick={() => openGradeForm(sub)}>
                        {sub.status === 'GRADED' ? 'Update Grade' : 'Grade'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* CREATE RUBRIC MODAL */}
      {showRubricModal && (
        <Modal isOpen={true} onClose={() => setShowRubricModal(false)} title="Create Grading Rubric" size="md">
          <form onSubmit={handleCreateRubric} className="space-y-4 py-2">
            <Input
              label="Rubric Title"
              value={rubricTitle}
              onChange={(e) => setRubricTitle(e.target.value)}
              required
            />
            <Input
              label="Description (Optional)"
              value={rubricDesc}
              onChange={(e) => setRubricDesc(e.target.value)}
            />
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">Criteria</label>
              {criteriaInputs.map((c, idx) => (
                <div key={idx} className="flex gap-2">
                  <Input
                    placeholder="Criterion title"
                    value={c.title}
                    onChange={(e) =>
                      setCriteriaInputs((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                      )
                    }
                  />
                  <Input
                    type="number"
                    className="w-24"
                    value={c.maxPoints}
                    onChange={(e) =>
                      setCriteriaInputs((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, maxPoints: e.target.value } : item))
                      )
                    }
                  />
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setCriteriaInputs((prev) => [...prev, { title: '', maxPoints: '20' }])}
              >
                + Add Criterion
              </Button>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" type="button" size="sm" onClick={() => setShowRubricModal(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" size="sm" isLoading={savingRubric}>
                Create Rubric
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* SCHEDULE SESSION MODAL */}
      {showSessionModal && (
        <Modal isOpen={true} onClose={() => setShowSessionModal(false)} title="Schedule Training Session" size="md">
          <form onSubmit={handleCreateSession} className="space-y-4 py-2">
            <Input
              label="Session Title"
              value={sessTitle}
              onChange={(e) => setSessTitle(e.target.value)}
              required
              placeholder="e.g. Live Resume Workshop"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Start Date & Time"
                type="datetime-local"
                value={sessStart}
                onChange={(e) => setSessStart(e.target.value)}
                required
              />
              <Input
                label="End Date & Time"
                type="datetime-local"
                value={sessEnd}
                onChange={(e) => setSessEnd(e.target.value)}
                required
              />
            </div>
            <Input
              label="Location or Room (Optional)"
              value={sessLocation}
              onChange={(e) => setSessLocation(e.target.value)}
              placeholder="Lab 2 or Virtual Room"
            />
            <Input
              label="Meeting Link (Optional)"
              value={sessLink}
              onChange={(e) => setSessLink(e.target.value)}
              placeholder="https://meet.example.com/session"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" type="button" size="sm" onClick={() => setShowSessionModal(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" size="sm" isLoading={savingSession}>
                Schedule Session
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ATTENDANCE MODAL */}
      {attendanceSession && (
        <Modal
          isOpen={true}
          onClose={() => setAttendanceSession(null)}
          title={`Attendance — ${attendanceSession.title}`}
          size="md"
        >
          <div className="space-y-4 py-2">
            {enrollments.length === 0 ? (
              <p className="text-xs text-slate-500">No active enrolled learners in this course.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {enrollments.map((enr) => {
                  const uid = enr.userId || enr.user?.id || '';
                  if (!uid) return null;
                  return (
                    <div key={uid} className="flex items-center justify-between gap-2 p-2.5 rounded border border-slate-200 text-xs">
                      <span className="font-semibold text-slate-900">{enr.user?.name || uid}</span>
                      <select
                        value={attendanceDraft[uid] || 'PRESENT'}
                        onChange={(e) =>
                          setAttendanceDraft((prev) => ({
                            ...prev,
                            [uid]: e.target.value as AttendanceStatus,
                          }))
                        }
                        className="rounded border border-slate-300 px-2 py-1 text-xs"
                      >
                        <option value="PRESENT">PRESENT</option>
                        <option value="LATE">LATE</option>
                        <option value="EXCUSED">EXCUSED</option>
                        <option value="ABSENT">ABSENT</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setAttendanceSession(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" isLoading={savingAttendance} onClick={handleSaveAttendance}>
                Save Attendance
              </Button>
            </div>
          </div>
        </Modal>
      )}
      <CompetencyMappingModal
        target={mappingTarget}
        onClose={() => setMappingTarget(null)}
      />
    </div>
  );
};
