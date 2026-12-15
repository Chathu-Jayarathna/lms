import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Course, Module, Lesson, AssignmentItem, CourseDiscussionItem } from '../../types/lms';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import {
  formatApiErrorDiagnostic,
  normalizeCourseDetailPayload,
} from '../../utils/apiParsers';
import { getProgrammeTheme } from '../../utils/programmeTheme';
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
  Bookmark,
  Bell,
  ClipboardList,
  MessageSquare,
  Send,
  Lock,
  Trash2,
  Reply,
} from 'lucide-react';

export const CourseLearningPage: React.FC = () => {
  const { courseId, lessonId: paramLessonId } = useParams<{
    courseId: string;
    lessonId?: string;
  }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [course, setCourse] = useState<Course | null>(null);
  const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Completed lessons set
  const [completedLessonIds, setCompletedLessonIds] = useState<Set<string>>(new Set());
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [bookmarkLoading, setBookmarkLoading] = useState(false);
  const [announcements, setAnnouncements] = useState<Array<{ id: string; title: string; content: string; createdAt: string }>>([]);
  const [showAnnouncements, setShowAnnouncements] = useState(false);
  const [downloadingResource, setDownloadingResource] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [submissionDrafts, setSubmissionDrafts] = useState<Record<string, string>>({});
  const [submissionFileDrafts, setSubmissionFileDrafts] = useState<Record<string, { fileId: string; name: string }>>({});
  const [uploadingSubmissionAssId, setUploadingSubmissionAssId] = useState<string | null>(null);
  const [submittingAssignmentId, setSubmittingAssignmentId] = useState<string | null>(null);
  const [discussions, setDiscussions] = useState<CourseDiscussionItem[]>([]);
  const [discussionInput, setDiscussionInput] = useState('');
  const [postingDiscussion, setPostingDiscussion] = useState(false);
  const [replyingToThreadId, setReplyingToThreadId] = useState<string | null>(null);
  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});
  const [postingReplyId, setPostingReplyId] = useState<string | null>(null);
  const [deletingDiscussionId, setDeletingDiscussionId] = useState<string | null>(null);
  const [filterDiscussionByLesson, setFilterDiscussionByLesson] = useState(false);

  // Fetch Course details and curriculum
  const fetchCurriculum = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch course details
      const courseRes = await api.get<any>(`/api/v1/courses/${courseId}`);
      const courseData: Course = normalizeCourseDetailPayload(courseRes);
      setCourse(courseData);

      // Check enrollment & programme approval guard
      const isUserEnrolled = Boolean(
        courseData.isEnrolled ??
        courseData.enrollment?.isEnrolled ??
        (courseData as any)?.enrollment?.hasContentAccess ??
        false
      );
      if (courseData.programmeApprovalRequired) {
        setError(
          'Administrator-approved programme enrollment is required before accessing this course or its learning materials.'
        );
        setLoading(false);
        return;
      }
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

      // 2b. Fetch course announcements (non-blocking if unavailable)
      try {
        const annRes = await api.get<any>(`/api/v1/courses/${courseId}/announcements`);
        const annList = annRes?.announcements || annRes?.data?.announcements || [];
        if (Array.isArray(annList)) {
          setAnnouncements(annList);
        }
      } catch {
        setAnnouncements([]);
      }

      // 2c. Fetch course assignments & discussions (non-blocking)
      try {
        const [assRes, discRes] = await Promise.all([
          api.get<any>(`/api/v1/courses/${courseId}/assignments`),
          api.get<any>(`/api/v1/courses/${courseId}/discussions`),
        ]);
        const assList = assRes?.assignments || assRes?.data?.assignments || [];
        const discList = discRes?.discussions || discRes?.data?.discussions || [];
        if (Array.isArray(assList)) setAssignments(assList);
        if (Array.isArray(discList)) setDiscussions(discList);
      } catch {
        setAssignments([]);
        setDiscussions([]);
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
          const lessonDetails: Lesson =
            lessonRes?.lesson || lessonRes?.data?.lesson || lessonRes?.data || lessonRes;
          const merged = { ...targetLesson, ...lessonDetails };
          setCurrentLesson(merged);
          setIsBookmarked(Boolean((merged as any).isBookmarked));
        } catch {
          setCurrentLesson(targetLesson);
          setIsBookmarked(Boolean((targetLesson as any).isBookmarked));
        }
      }
    } catch (err: unknown) {
      const diag = formatApiErrorDiagnostic(err, 'Failed to load course materials.');
      setError(diag.diagnostic ? `${diag.message} (${diag.diagnostic})` : diag.message);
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

  // Toggle bookmark on current lesson
  const handleToggleBookmark = async () => {
    if (!currentLesson) return;
    setBookmarkLoading(true);
    setFeedbackMsg(null);
    try {
      if (isBookmarked) {
        await api.delete(`/api/v1/student/bookmarks/${currentLesson.id}`);
        setIsBookmarked(false);
        setFeedbackMsg('Lesson bookmark removed.');
      } else {
        await api.post('/api/v1/student/bookmarks', { lessonId: currentLesson.id });
        setIsBookmarked(true);
        setFeedbackMsg('Lesson saved to your study bookmarks.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update lesson bookmark.');
    } finally {
      setBookmarkLoading(false);
    }
  };

  // Secure download handler: mint short-lived signed URL for private uploads, open external links directly
  const handleResourceDownload = async (url?: string) => {
    if (!url) return;
    const fileMatch = url.match(/\/files\/([a-zA-Z0-9_-]+)\/download/);
    if (!fileMatch || !fileMatch[1]) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }

    const fileId = fileMatch[1];
    setDownloadingResource(url);
    try {
      const signedRes = await api.post<any>(`/api/v1/uploads/files/${fileId}/signed-url`);
      const signedUrl = signedRes?.signedUrl || signedRes?.data?.signedUrl;
      if (signedUrl) {
        window.open(signedUrl, '_blank', 'noopener,noreferrer');
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate secure download link.');
    } finally {
      setDownloadingResource(null);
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
      const lessonDetails: Lesson =
        lessonRes?.lesson || lessonRes?.data?.lesson || lessonRes?.data || lessonRes;
      setCurrentLesson({ ...lesson, ...lessonDetails });
    } catch {
      // already set
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading lesson player & curriculum..." className="py-24" />;
  }

  if (error) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate('/student/my-courses')}
          >
            Back to My Courses
          </Button>
          {course?.programmeId && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate(`/student/programmes/${course.programmeId}`)}
            >
              View Programme Approval Status
            </Button>
          )}
          {courseId && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/student/courses/${courseId}`)}
            >
              Course Overview
            </Button>
          )}
        </div>
        <Alert variant="danger">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            <Button variant="outline" size="xs" onClick={fetchCurriculum}>
              Retry
            </Button>
          </div>
        </Alert>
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
          {(course?.id || courseId) && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => navigate(`/student/courses/${course?.id || courseId}`)}
            >
              Overview
            </Button>
          )}
          <div className="h-4 w-[1px] bg-slate-200" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {course?.programme && (() => {
                const progTheme = getProgrammeTheme(
                  course.programme.id || course.programmeId,
                  course.programme.code || course.programme.title
                );
                return (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${progTheme.badgeClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${progTheme.dotClass}`} aria-hidden="true" />
                    {course.programme.title}
                  </span>
                );
              })()}
              <h1 className="text-xs sm:text-sm font-bold text-slate-900 truncate max-w-[240px] sm:max-w-md">
                {course?.title}
              </h1>
            </div>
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

          {/* Bookmark lesson */}
          {currentLesson && (
            <Button
              variant={isBookmarked ? 'secondary' : 'outline'}
              size="xs"
              disabled={bookmarkLoading}
              icon={<Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current text-amber-600' : ''}`} />}
              onClick={handleToggleBookmark}
            >
              {isBookmarked ? 'Bookmarked' : 'Bookmark'}
            </Button>
          )}

          {/* Course announcements toggle */}
          {announcements.length > 0 && (
            <Button
              variant="outline"
              size="xs"
              icon={<Bell className="w-3.5 h-3.5 text-sky-600" />}
              onClick={() => setShowAnnouncements((prev) => !prev)}
            >
              Announcements ({announcements.length})
            </Button>
          )}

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

      {showAnnouncements && announcements.length > 0 && (
        <div className="bg-sky-50/70 border border-sky-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-sky-900 uppercase tracking-wider flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5" />
              Course Announcements ({announcements.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowAnnouncements(false)}
              className="text-xs font-medium text-sky-700 hover:underline"
            >
              Close
            </button>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {announcements.map((ann) => (
              <div key={ann.id} className="bg-white border border-sky-100 rounded-lg p-3">
                <p className="text-xs font-bold text-slate-900">{ann.title}</p>
                <p className="text-xs text-slate-600 mt-0.5">{ann.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}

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
                    {currentLesson.resourceDetails?.isEmbeddable &&
                    currentLesson.resourceDetails?.embedUrl &&
                    (currentLesson.resourceDetails.provider === 'YOUTUBE' ||
                      currentLesson.resourceDetails.provider === 'VIMEO') ? (
                      <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-900 shadow-inner">
                        <iframe
                          src={currentLesson.resourceDetails.embedUrl}
                          title={currentLesson.title}
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : currentLesson.resourceDetails?.isPlayable &&
                      (currentLesson.resourceDetails.provider === 'HTML5_VIDEO' ||
                        currentLesson.resourceDetails.provider === 'INTERNAL_STORAGE') ? (
                      <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-900 shadow-inner">
                        <video
                          controls
                          preload="metadata"
                          src={currentLesson.resourceDetails.embedUrl || currentLesson.contentRef}
                          className="w-full h-full"
                        >
                          Your browser does not support inline video playback.
                        </video>
                      </div>
                    ) : (
                      <div className="aspect-video w-full rounded-xl bg-slate-900 flex flex-col items-center justify-center text-white p-6 shadow-inner relative overflow-hidden">
                        <Video className="w-16 h-16 text-sky-400 opacity-80 mb-3" />
                        <p className="text-sm font-semibold max-w-md text-center">
                          External Multimedia Lecture Stream
                        </p>
                        <p className="text-xs text-slate-400 mt-1 max-w-md text-center break-all font-mono">
                          {currentLesson.contentRef}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                      <span>
                        <strong>Viewing Note:</strong> If embedded playback is restricted in your browser, open the lecture directly.
                      </span>
                      <a
                        href={currentLesson.resourceDetails?.normalizedUrl || currentLesson.contentRef}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs transition shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Video Stream
                      </a>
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
                        <button
                          type="button"
                          disabled={downloadingResource === currentLesson.contentRef}
                          onClick={() => void handleResourceDownload(currentLesson.contentRef)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-medium text-xs transition disabled:opacity-60"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {downloadingResource === currentLesson.contentRef
                            ? 'Preparing Secure Download...'
                            : `Download Document (${currentLesson.title})`}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : currentLesson.contentType === 'LINK' ? (
                  /* 3. EXTERNAL LINK RESOURCE */
                  <div className="space-y-4">
                    <div className="p-8 rounded-xl border border-slate-200 bg-sky-50/40 flex flex-col items-center text-center">
                      <ExternalLink className="w-12 h-12 text-sky-600 mb-3" />
                      <h3 className="text-base font-bold text-slate-900">
                        External Reading &amp; Resource
                      </h3>
                      <p className="text-xs text-slate-500 max-w-md mt-1 break-all font-mono">
                        {currentLesson.contentRef}
                      </p>
                      <div className="mt-5">
                        <a
                          href={currentLesson.resourceDetails?.normalizedUrl || currentLesson.contentRef}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open Resource in New Tab
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* 4. TEXT / ARTICLE CONTENT */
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

                {/* Lesson Learning Objectives & Attached Resources */}
                {(currentLesson.description ||
                  (currentLesson.learningObjectives && currentLesson.learningObjectives.length > 0) ||
                  (currentLesson.resources && currentLesson.resources.length > 0)) && (
                  <div className="mt-6 pt-5 border-t border-slate-100 space-y-4">
                    {currentLesson.description && (
                      <div>
                        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-1">
                          Lesson Overview
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{currentLesson.description}</p>
                      </div>
                    )}

                    {currentLesson.learningObjectives && currentLesson.learningObjectives.length > 0 && (
                      <div>
                        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-1">
                          Learning Objectives
                        </h3>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                          {currentLesson.learningObjectives.map((o, idx) => (
                            <li key={idx}>{o}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {currentLesson.resources && currentLesson.resources.length > 0 && (
                      <div>
                        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                          Supplementary Learning Materials ({currentLesson.resources.length})
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {currentLesson.resources.map((res) => (
                            <button
                              key={res.id}
                              type="button"
                              disabled={downloadingResource === res.url}
                              onClick={() => void handleResourceDownload(res.url)}
                              className="p-2.5 rounded-lg border border-slate-200 hover:border-sky-300 bg-slate-50/70 flex items-center justify-between gap-2 text-xs text-left disabled:opacity-60"
                            >
                              <span className="font-semibold text-slate-800 truncate flex items-center gap-1.5">
                                <Download className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                {res.title}
                              </span>
                              <Badge variant="outline" size="sm" className="text-[10px]">
                                {res.resourceType}
                              </Badge>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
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

      {/* Course Assignments, Submissions, Grades & Trainer Feedback */}
      {assignments.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <ClipboardList className="w-4 h-4 text-sky-600" />
            <h2 className="text-base font-bold text-slate-900">
              Course Assignments & Trainer Feedback ({assignments.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {assignments.map((ass) => {
              const sub = ass.mySubmission;
              return (
                <div key={ass.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-slate-900">{ass.title}</p>
                      <p className="text-slate-600 mt-0.5">{ass.instructions}</p>
                      {ass.attachmentUrl && (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="mt-2"
                          icon={<Download className="w-3.5 h-3.5" />}
                          isLoading={downloadingResource === ass.attachmentUrl}
                          onClick={() => void handleResourceDownload(ass.attachmentUrl!)}
                        >
                          {ass.attachmentName ? `Download Brief: ${ass.attachmentName}` : 'Download Assignment Attachment'}
                        </Button>
                      )}
                    </div>
                    <Badge variant="outline" size="sm">
                      Max {ass.maxScore} pts
                    </Badge>
                  </div>

                  {sub && (
                    <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Badge variant={sub.status === 'GRADED' ? 'success' : 'info'} size="sm">
                          {sub.status}
                        </Badge>
                        {sub.score !== null && sub.score !== undefined && (
                          <span className="font-extrabold text-emerald-700 text-sm tabular-nums">
                            Grade: {sub.score} / {ass.maxScore}
                          </span>
                        )}
                      </div>
                      {sub.feedback && (
                        <p className="text-slate-700 bg-emerald-50/60 border border-emerald-200 rounded p-2">
                          <strong>Trainer Feedback:</strong> {sub.feedback}
                        </p>
                      )}
                      {sub.feedbackAttachmentUrl && (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          icon={<Download className="w-3.5 h-3.5" />}
                          isLoading={downloadingResource === sub.feedbackAttachmentUrl}
                          onClick={() => void handleResourceDownload(sub.feedbackAttachmentUrl!)}
                        >
                          Download Trainer Feedback Attachment
                        </Button>
                      )}
                      {sub.attachmentUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          icon={<Download className="w-3.5 h-3.5" />}
                          isLoading={downloadingResource === sub.attachmentUrl}
                          onClick={() => void handleResourceDownload(sub.attachmentUrl!)}
                        >
                          Download My Submitted File
                        </Button>
                      )}
                      {sub.rubricScores && sub.rubricScores.length > 0 && (
                        <div className="space-y-1 pt-1">
                          {sub.rubricScores.map((r, idx) => (
                            <div key={idx} className="flex justify-between text-[11px] text-slate-600">
                              <span>{r.title || r.criterionId}</span>
                              <span className="font-semibold">{r.pointsAwarded} pts</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {ass.status === 'PUBLISHED' && (
                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        placeholder={sub ? 'Update your assignment submission...' : 'Write your assignment response...'}
                        value={submissionDrafts[ass.id] ?? ''}
                        onChange={(e) =>
                          setSubmissionDrafts((prev) => ({ ...prev, [ass.id]: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        {ass.allowFileSubmission && (
                          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                            <span>
                              {uploadingSubmissionAssId === ass.id
                                ? 'Uploading...'
                                : submissionFileDrafts[ass.id]?.name || 'Attach Submission File'}
                            </span>
                            <input
                              type="file"
                              className="hidden"
                              disabled={uploadingSubmissionAssId === ass.id}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file || !courseId) return;
                                setUploadingSubmissionAssId(ass.id);
                                setError(null);
                                try {
                                  const fd = new FormData();
                                  fd.append('file', file);
                                  fd.append('courseId', courseId);
                                  fd.append('assignmentId', ass.id);
                                  const upRes = await api.postFormData<any>('/api/v1/uploads/submissions', fd);
                                  const fileData = upRes?.file || upRes?.data?.file || upRes?.data || upRes;
                                  if (fileData?.fileId) {
                                    setSubmissionFileDrafts((prev) => ({
                                      ...prev,
                                      [ass.id]: { fileId: fileData.fileId, name: fileData.originalName || file.name },
                                    }));
                                  }
                                } catch (err: unknown) {
                                  setError(err instanceof Error ? err.message : 'Failed to upload submission file.');
                                } finally {
                                  setUploadingSubmissionAssId(null);
                                }
                              }}
                            />
                          </label>
                        )}
                        <Button
                          variant="primary"
                          size="xs"
                          isLoading={submittingAssignmentId === ass.id}
                          icon={<Send className="w-3.5 h-3.5" />}
                          onClick={async () => {
                            const text = (submissionDrafts[ass.id] || '').trim();
                            const fileDraft = submissionFileDrafts[ass.id];
                            if ((!text && !fileDraft) || !courseId) return;
                            setSubmittingAssignmentId(ass.id);
                            try {
                              await api.post(`/api/v1/courses/${courseId}/assignments/${ass.id}/submit`, {
                                ...(text ? { submissionText: text } : {}),
                                ...(fileDraft ? { attachmentFileId: fileDraft.fileId } : {}),
                              });
                              setSubmissionDrafts((prev) => ({ ...prev, [ass.id]: '' }));
                              setSubmissionFileDrafts((prev) => {
                                const next = { ...prev };
                                delete next[ass.id];
                                return next;
                              });
                              setFeedbackMsg(`Assignment "${ass.title}" submitted successfully!`);
                              await fetchCurriculum();
                            } catch (err: unknown) {
                              setError(err instanceof Error ? err.message : 'Failed to submit assignment.');
                            } finally {
                              setSubmittingAssignmentId(null);
                            }
                          }}
                        >
                          {sub ? 'Resubmit Response' : 'Submit Assignment'}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Course Discussion Forum */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-sky-600" />
            <h2 className="text-base font-bold text-slate-900">
              Course Q&A & Discussions ({discussions.length})
            </h2>
          </div>

          {currentLesson && (
            <Button
              type="button"
              variant={filterDiscussionByLesson ? 'primary' : 'outline'}
              size="xs"
              onClick={() => setFilterDiscussionByLesson((prev) => !prev)}
            >
              {filterDiscussionByLesson ? 'Showing Current Lesson' : 'Filter by Current Lesson'}
            </Button>
          )}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!courseId || !discussionInput.trim()) return;
            setPostingDiscussion(true);
            try {
              await api.post(`/api/v1/courses/${courseId}/discussions`, {
                title: currentLesson ? `Question: ${currentLesson.title}` : 'Student Question',
                content: discussionInput.trim(),
                ...(filterDiscussionByLesson && currentLesson ? { lessonId: currentLesson.id } : {}),
              });
              setDiscussionInput('');
              await fetchCurriculum();
            } catch (err: unknown) {
              setError(err instanceof Error ? err.message : 'Could not post question.');
            } finally {
              setPostingDiscussion(false);
            }
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={discussionInput}
            onChange={(e) => setDiscussionInput(e.target.value)}
            placeholder="Ask a question or share a reflection with your trainer and cohort..."
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
          />
          <Button type="submit" size="xs" isLoading={postingDiscussion}>
            Post Question
          </Button>
        </form>

        {(() => {
          const visibleThreads =
            filterDiscussionByLesson && currentLesson
              ? discussions.filter((t) => t.lessonId === currentLesson.id)
              : discussions;
          const isCourseManager =
            user?.role === 'ADMIN' ||
            Boolean(course?.permissions?.canManage) ||
            (course?.instructorId && user?.id === course.instructorId);

          if (visibleThreads.length === 0) {
            return (
              <p className="text-xs text-slate-500">
                {filterDiscussionByLesson && currentLesson
                  ? 'No discussion threads for this lesson yet.'
                  : 'No course discussions yet. Start a thread above.'}
              </p>
            );
          }

          return (
            <div className="space-y-3">
              {visibleThreads.slice(0, 10).map((thread) => {
                const canDeleteThread =
                  isCourseManager || (user?.id === thread.author.id && !thread.isLocked);

                return (
                  <div
                    key={thread.id}
                    className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">{thread.author.name}</span>
                        <Badge variant="outline" size="sm" className="text-[10px]">
                          {thread.author.role}
                        </Badge>
                        {thread.lesson?.title && (
                          <Badge variant="info" size="sm" className="text-[10px]">
                            {thread.lesson.title}
                          </Badge>
                        )}
                        {thread.isPinned && <Badge variant="warning" size="sm">Pinned</Badge>}
                        {thread.isResolved && <Badge variant="success" size="sm">Resolved</Badge>}
                        {thread.isLocked && (
                          <Badge variant="outline" size="sm" className="text-rose-700 border-rose-200 bg-rose-50">
                            <Lock className="w-3 h-3 mr-1 inline" />
                            Locked
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!thread.isLocked && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            icon={<Reply className="w-3.5 h-3.5" />}
                            onClick={() =>
                              setReplyingToThreadId((prev) => (prev === thread.id ? null : thread.id))
                            }
                          >
                            Reply
                          </Button>
                        )}

                        {canDeleteThread && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            isLoading={deletingDiscussionId === thread.id}
                            aria-label="Delete discussion thread"
                            onClick={async () => {
                              if (!courseId) return;
                              setDeletingDiscussionId(thread.id);
                              try {
                                await api.delete(`/api/v1/courses/${courseId}/discussions/${thread.id}`);
                                await fetchCurriculum();
                              } catch (err: unknown) {
                                setError(
                                  err instanceof Error ? err.message : 'Could not delete post.'
                                );
                              } finally {
                                setDeletingDiscussionId(null);
                              }
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {thread.title && (
                      <div className="font-semibold text-slate-900">{thread.title}</div>
                    )}
                    <p className="text-slate-700">{thread.content}</p>

                    {thread.isLocked && (
                      <p className="text-[11px] text-rose-700 font-medium">
                        This discussion thread has been locked by your trainer.
                      </p>
                    )}

                    {thread.replies && thread.replies.length > 0 && (
                      <div className="pl-3 border-l-2 border-sky-200 space-y-1.5 mt-1">
                        {thread.replies.map((rep) => {
                          const canDeleteReply =
                            isCourseManager || (user?.id === rep.author.id && !thread.isLocked);
                          return (
                            <div key={rep.id} className="flex items-start justify-between gap-2 text-slate-600">
                              <p>
                                <strong className="text-slate-900">{rep.author.name}:</strong>{' '}
                                {rep.content}
                              </p>
                              {canDeleteReply && (
                                <button
                                  type="button"
                                  aria-label="Delete reply"
                                  className="text-slate-400 hover:text-rose-600 shrink-0"
                                  onClick={async () => {
                                    if (!courseId) return;
                                    setDeletingDiscussionId(rep.id);
                                    try {
                                      await api.delete(
                                        `/api/v1/courses/${courseId}/discussions/${rep.id}`
                                      );
                                      await fetchCurriculum();
                                    } catch (err: unknown) {
                                      setError(
                                        err instanceof Error ? err.message : 'Could not delete reply.'
                                      );
                                    } finally {
                                      setDeletingDiscussionId(null);
                                    }
                                  }}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {replyingToThreadId === thread.id && !thread.isLocked && (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={replyInputs[thread.id] || ''}
                          onChange={(e) =>
                            setReplyInputs((prev) => ({ ...prev, [thread.id]: e.target.value }))
                          }
                          placeholder="Write a reply..."
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                        />
                        <Button
                          type="button"
                          size="xs"
                          isLoading={postingReplyId === thread.id}
                          onClick={async () => {
                            const content = (replyInputs[thread.id] || '').trim();
                            if (!courseId || !content) return;
                            setPostingReplyId(thread.id);
                            try {
                              await api.post(`/api/v1/courses/${courseId}/discussions`, {
                                parentId: thread.id,
                                content,
                              });
                              setReplyInputs((prev) => ({ ...prev, [thread.id]: '' }));
                              setReplyingToThreadId(null);
                              await fetchCurriculum();
                            } catch (err: unknown) {
                              setError(
                                err instanceof Error ? err.message : 'Could not post reply.'
                              );
                            } finally {
                              setPostingReplyId(null);
                            }
                          }}
                        >
                          Send Reply
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })()}
      </div>
    </div>
  );
};
