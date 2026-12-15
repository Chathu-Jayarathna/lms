import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { NotificationItem, NotificationMeta, NotificationPreferences } from '../../types/lms';
import {
  Card,
  Button,
  Badge,
  LoadingSpinner,
  EmptyState,
  ErrorState,
  Tabs,
  Modal,
  Alert,
} from '../../components/ui';
import {
  Bell,
  CheckCircle,
  BookOpen,
  Award,
  AlertCircle,
  Clock,
  CheckCheck,
  Settings,
  Trash2,
  RotateCcw,
  ExternalLink,
  Layers,
  User,
} from 'lucide-react';

const DEFAULT_PREFERENCES: NotificationPreferences = {
  emailNotifications: true,
  studyReminders: true,
  inAppCourseNotifications: true,
  inAppAssessmentNotifications: true,
  inAppDeadlineReminders: true,
  inAppAnnouncementNotifications: true,
  inAppDiscussionNotifications: true,
};

const PREFERENCE_ITEMS: Array<{
  key: keyof NotificationPreferences;
  label: string;
  description: string;
}> = [
  {
    key: 'inAppCourseNotifications',
    label: 'Course Enrollments & Updates',
    description: 'Confirmations, enrollment updates, and course status alerts.',
  },
  {
    key: 'inAppAssessmentNotifications',
    label: 'Assessments, Assignments & Grades',
    description: 'New quizzes/assignments, submissions, and released grades or feedback.',
  },
  {
    key: 'inAppDeadlineReminders',
    label: 'Assignment Deadline Reminders',
    description: 'In-app reminders when upcoming assignments are due within 48 hours.',
  },
  {
    key: 'inAppAnnouncementNotifications',
    label: 'Course Announcements',
    description: 'Broadcast updates sent by course trainers and training administrators.',
  },
  {
    key: 'inAppDiscussionNotifications',
    label: 'Course Discussions & Replies',
    description: 'Alerts when learners or trainers reply to your course discussion threads.',
  },
  {
    key: 'studyReminders',
    label: 'Study Reminders',
    description: 'Master toggle for deadline and daily learning nudges.',
  },
  {
    key: 'emailNotifications',
    label: 'Optional Email Delivery',
    description: 'Receive email copies when external mail delivery is configured.',
  },
];

function parseMeta(item: NotificationItem): NotificationMeta | null {
  if (item.meta && typeof item.meta === 'object') return item.meta;
  if (typeof item.metadata === 'string' && item.metadata.trim()) {
    try {
      const parsed = JSON.parse(item.metadata);
      return parsed && typeof parsed === 'object' ? (parsed as NotificationMeta) : null;
    } catch {
      return null;
    }
  }
  return null;
}

function resolveNotificationTargetUrl(item: NotificationItem, role?: string): string | null {
  const meta = parseMeta(item);
  const courseId = item.courseId || meta?.courseId;
  if (role === 'ADMIN') {
    return item.actionUrl || meta?.reviewUrl || (courseId ? `/admin/courses/${courseId}` : null);
  }
  if (role === 'INSTRUCTOR') {
    return item.actionUrl || meta?.actionUrl || (courseId ? `/instructor/courses/${courseId}/edit` : null);
  }
  return item.actionUrl || (courseId ? `/student/courses/${courseId}` : null);
}

export const NotificationsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'UNREAD' | 'COURSE' | 'QUIZ' | 'ANNOUNCEMENT'>('ALL');
  const [selectedNotification, setSelectedNotification] = useState<NotificationItem | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefsLoading, setPrefsLoading] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsError, setPrefsError] = useState<string | null>(null);
  const [prefsSavedMsg, setPrefsSavedMsg] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<NotificationPreferences>(DEFAULT_PREFERENCES);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<any>('/api/v1/notifications');
      const items: NotificationItem[] = Array.isArray(res)
        ? res
        : res?.notifications || res?.data?.notifications || (Array.isArray(res?.data) ? res.data : []);
      const unread = res?.unreadCount ?? res?.data?.unreadCount ?? items.filter((n) => !n.isRead).length;

      setNotifications(items);
      setUnreadCount(unread);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkAsRead = async (id: string) => {
    const target = notifications.find((n) => n.id === id);
    if (target?.isRead) return;
    try {
      await api.patch(`/api/v1/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setSelectedNotification((prev) => (prev?.id === id ? { ...prev, isRead: true } : prev));
      setUnreadCount((prev) => Math.max(0, prev - 1));
      window.dispatchEvent(new Event('tgl:notifications-updated'));
    } catch {
      // non-fatal
    }
  };

  const handleOpenNotification = async (item: NotificationItem) => {
    setSelectedNotification(item);
    if (!item.isRead) {
      await handleMarkAsRead(item.id);
    }
  };

  const handleNavigateFromNotification = async (item: NotificationItem, overrideUrl?: string | null) => {
    const targetUrl = overrideUrl || resolveNotificationTargetUrl(item, user?.role);
    if (!item.isRead) {
      await handleMarkAsRead(item.id);
    }
    setSelectedNotification(null);
    if (targetUrl) {
      navigate(targetUrl);
    }
  };

  const handleMarkAsUnread = async (id: string) => {
    try {
      await api.patch(`/api/v1/notifications/${id}/unread`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: false } : n))
      );
      setUnreadCount((prev) => prev + 1);
      window.dispatchEvent(new Event('tgl:notifications-updated'));
    } catch {
      // non-fatal
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      const target = notifications.find((n) => n.id === id);
      await api.delete(`/api/v1/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (target && !target.isRead) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
      window.dispatchEvent(new Event('tgl:notifications-updated'));
    } catch {
      // non-fatal
    }
  };

  const handleOpenPreferences = async () => {
    setPrefsOpen(true);
    setPrefsLoading(true);
    setPrefsError(null);
    setPrefsSavedMsg(null);
    try {
      const res = await api.get<any>('/api/v1/notifications/preferences');
      const loaded = res?.preferences || res?.data?.preferences;
      if (loaded) {
        setPreferences({ ...DEFAULT_PREFERENCES, ...loaded });
      }
    } catch (err: unknown) {
      setPrefsError(err instanceof Error ? err.message : 'Could not load notification preferences.');
    } finally {
      setPrefsLoading(false);
    }
  };

  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    setPrefsError(null);
    setPrefsSavedMsg(null);
    try {
      const res = await api.patch<any>('/api/v1/notifications/preferences', preferences);
      const updated = res?.preferences || res?.data?.preferences;
      if (updated) {
        setPreferences({ ...DEFAULT_PREFERENCES, ...updated });
      }
      setPrefsSavedMsg('Notification preferences saved.');
    } catch (err: unknown) {
      setPrefsError(err instanceof Error ? err.message : 'Could not save notification preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await api.post('/api/v1/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      window.dispatchEvent(new Event('tgl:notifications-updated'));
    } catch {
      // non-fatal
    }
  };

  const filtered = notifications.filter((n) => {
    if (filter === 'UNREAD') return !n.isRead;
    if (filter === 'ALL') return true;
    return n.type === filter;
  });

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'COURSE':
        return <BookOpen className="w-4 h-4 text-sky-600" />;
      case 'QUIZ':
        return <Award className="w-4 h-4 text-amber-600" />;
      case 'ANNOUNCEMENT':
        return <Bell className="w-4 h-4 text-purple-600" />;
      default:
        return <AlertCircle className="w-4 h-4 text-slate-500" />;
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading your notifications..." className="py-24" />;
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="info" size="sm">
                {user?.role === 'ADMIN'
                  ? 'Admin Notification Centre'
                  : user?.role === 'INSTRUCTOR'
                  ? 'Trainer Notification Centre'
                  : 'Platform Notifications'}
              </Badge>
              {unreadCount > 0 && (
                <Badge variant="warning" size="sm">
                  {unreadCount} Unread
                </Badge>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Notifications & Announcements
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {user?.role === 'ADMIN'
                ? 'Review trainer course submissions, track approval alerts, and open courses directly for administrative inspection.'
                : user?.role === 'INSTRUCTOR'
                ? 'Track course approval decisions, publication confirmations, revision feedback, and learner alerts.'
                : 'Stay updated on course milestones, assessment results, and instructor updates.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<Settings className="w-4 h-4 text-slate-600" />}
              onClick={handleOpenPreferences}
            >
              Preferences
            </Button>

            {unreadCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                icon={<CheckCheck className="w-4 h-4 text-sky-600" />}
                onClick={handleMarkAllAsRead}
              >
                Mark All as Read
              </Button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <Tabs
            variant="pills"
            ariaLabel="Filter notifications"
            activeTab={filter}
            onChange={setFilter}
            tabs={[
              { id: 'ALL', label: 'All', badge: notifications.length },
              { id: 'UNREAD', label: 'Unread', badge: unreadCount },
              { id: 'COURSE', label: 'Courses' },
              { id: 'QUIZ', label: 'Assessments' },
              { id: 'ANNOUNCEMENT', label: 'Announcements' },
            ]}
          />
        </div>
      </div>

      {error && (
        <ErrorState
          title="Could Not Load Notifications"
          message={error}
          onRetry={fetchNotifications}
        />
      )}

      {/* Notifications List */}
      {!error && filtered.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-8 h-8 text-slate-400" />}
          title={filter === 'UNREAD' ? 'No unread notifications' : 'No notifications'}
          description={
            filter === 'UNREAD'
              ? 'You have caught up with all learning alerts and course announcements.'
              : 'You do not have any notifications recorded at this time.'
          }
        />
      ) : (
        <Card className="border-slate-200 divide-y divide-slate-100">
          {filtered.map((item) => {
            const meta = parseMeta(item);
            const targetUrl = resolveNotificationTargetUrl(item, user?.role);
            return (
              <div
                key={item.id}
                className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition-colors ${
                  !item.isRead ? 'bg-sky-50/50' : 'bg-white'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                    {getTypeIcon(item.type)}
                  </div>

                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleOpenNotification(item)}
                        className="text-left text-sm font-bold text-slate-900 hover:text-sky-700 leading-snug underline-offset-2 hover:underline"
                      >
                        {item.title}
                      </button>
                      <Badge variant="outline" size="sm" className="text-[10px] uppercase">
                        {item.type}
                      </Badge>
                      {meta?.courseStatus && (
                        <Badge
                          variant={
                            meta.courseStatus === 'PENDING_APPROVAL'
                              ? 'warning'
                              : meta.courseStatus === 'PUBLISHED' || meta.courseStatus === 'APPROVED'
                              ? 'success'
                              : meta.courseStatus === 'REJECTED'
                              ? 'danger'
                              : 'info'
                          }
                          size="sm"
                          className="text-[10px]"
                        >
                          {meta.courseStatus.replace(/_/g, ' ')}
                        </Badge>
                      )}
                      {!item.isRead && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-700">
                          <span className="w-2 h-2 rounded-full bg-sky-600 inline-block" />
                          Unread
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.content || item.message}
                    </p>

                    {meta && (meta.trainerName || meta.programmeTitle || meta.certificationAlignment) && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-slate-600">
                        {meta.trainerName && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100">
                            <User className="w-3 h-3 text-slate-500" />
                            Trainer: {meta.trainerName}
                          </span>
                        )}
                        {meta.programmeTitle && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100">
                            <Layers className="w-3 h-3 text-slate-500" />
                            {meta.programmeTitle}
                          </span>
                        )}
                        {meta.certificationAlignment && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-medium">
                            <Award className="w-3 h-3" />
                            {meta.certificationAlignment}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(meta?.submittedAt || item.createdAt).toLocaleString()}
                      </span>

                      <button
                        type="button"
                        onClick={() => void handleOpenNotification(item)}
                        className="text-[11px] font-semibold text-slate-600 hover:text-sky-700"
                      >
                        Open Notification
                      </button>

                      {targetUrl && (
                        <button
                          type="button"
                          onClick={() => void handleNavigateFromNotification(item, targetUrl)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:text-sky-800"
                        >
                          <span>
                            {user?.role === 'ADMIN'
                              ? 'Review Submitted Course'
                              : user?.role === 'INSTRUCTOR'
                              ? 'Open Course Editor'
                              : 'Open Course'}
                          </span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!item.isRead ? (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleMarkAsRead(item.id)}
                      title="Mark as read"
                      aria-label="Mark as read"
                    >
                      <CheckCircle className="w-4 h-4 text-slate-400 hover:text-sky-600" />
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleMarkAsUnread(item.id)}
                      title="Mark as unread"
                      aria-label="Mark as unread"
                    >
                      <RotateCcw className="w-4 h-4 text-slate-400 hover:text-amber-600" />
                    </Button>
                  )}

                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => handleDeleteNotification(item.id)}
                    title="Delete notification"
                    aria-label="Delete notification"
                  >
                    <Trash2 className="w-4 h-4 text-slate-400 hover:text-rose-600" />
                  </Button>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      <Modal
        isOpen={Boolean(selectedNotification)}
        onClose={() => setSelectedNotification(null)}
        title={selectedNotification?.title || 'Notification Details'}
        description={
          selectedNotification
            ? `Received ${new Date(selectedNotification.createdAt).toLocaleString()}`
            : undefined
        }
        size="md"
        footer={
          selectedNotification ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setSelectedNotification(null)}>
                Close
              </Button>
              {user?.role === 'ADMIN' &&
                parseMeta(selectedNotification)?.oversightQueueUrl && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void handleNavigateFromNotification(
                        selectedNotification,
                        parseMeta(selectedNotification)?.oversightQueueUrl
                      )
                    }
                  >
                    Open Oversight Review Modal
                  </Button>
                )}
              {resolveNotificationTargetUrl(selectedNotification, user?.role) && (
                <Button
                  size="sm"
                  onClick={() =>
                    void handleNavigateFromNotification(selectedNotification)
                  }
                  className="gap-1.5"
                >
                  <span>
                    {selectedNotification.actionUrl?.includes('/admin/enrollments')
                      ? 'Review Enrollment Request'
                      : selectedNotification.actionUrl?.includes('/programmes/')
                      ? 'Open Programme Page'
                      : user?.role === 'ADMIN'
                      ? 'Go to Course Review Page'
                      : user?.role === 'INSTRUCTOR'
                      ? 'Open Course Editor'
                      : 'Open Course'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          ) : undefined
        }
      >
        {selectedNotification && (() => {
          const meta = parseMeta(selectedNotification);
          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" size="sm">{selectedNotification.type}</Badge>
                <Badge variant={selectedNotification.isRead ? 'success' : 'warning'} size="sm">
                  {selectedNotification.isRead ? 'Read' : 'Unread'}
                </Badge>
                {meta?.courseStatus && (
                  <Badge variant="info" size="sm">
                    Status: {meta.courseStatus}
                  </Badge>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 leading-relaxed">
                {selectedNotification.content || selectedNotification.message}
              </div>

              {meta && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {meta.courseTitle && (
                    <div className="rounded-lg border border-slate-200 p-2.5">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block">
                        Course Title
                      </span>
                      <span className="font-semibold text-slate-900">{meta.courseTitle}</span>
                    </div>
                  )}
                  {meta.trainerName && (
                    <div className="rounded-lg border border-slate-200 p-2.5">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block">
                        Trainer
                      </span>
                      <span className="font-semibold text-slate-900">{meta.trainerName}</span>
                    </div>
                  )}
                  {meta.programmeTitle && (
                    <div className="rounded-lg border border-slate-200 p-2.5">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block">
                        Programme
                      </span>
                      <span className="font-semibold text-slate-900">{meta.programmeTitle}</span>
                    </div>
                  )}
                  {meta.certificationAlignment && (
                    <div className="rounded-lg border border-slate-200 p-2.5">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block">
                        Certification Alignment
                      </span>
                      <span className="font-semibold text-indigo-700">
                        {meta.certificationAlignment}
                      </span>
                    </div>
                  )}
                  {(meta.submittedAt || meta.reviewedAt) && (
                    <div className="rounded-lg border border-slate-200 p-2.5 sm:col-span-2">
                      <span className="text-[10px] uppercase font-semibold text-slate-400 block">
                        {meta.submittedAt ? 'Submission Date' : 'Decision Date'}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {new Date(meta.submittedAt || meta.reviewedAt!).toLocaleString()}
                      </span>
                    </div>
                  )}
                  {meta.feedback && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 sm:col-span-2">
                      <span className="text-[10px] uppercase font-semibold text-amber-700 block">
                        Administrator Feedback
                      </span>
                      <span className="text-slate-800">{meta.feedback}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      <Modal
        isOpen={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        title="Notification Preferences"
        description="Choose which alerts and reminders you want to receive."
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setPrefsOpen(false)}>
              Close
            </Button>
            <Button
              size="sm"
              isLoading={savingPrefs}
              disabled={prefsLoading}
              onClick={handleSavePreferences}
            >
              Save Preferences
            </Button>
          </div>
        }
      >
        {prefsLoading ? (
          <LoadingSpinner size="md" message="Loading preferences..." className="py-8" />
        ) : (
          <div className="space-y-3">
            {prefsError && <Alert variant="danger">{prefsError}</Alert>}
            {prefsSavedMsg && <Alert variant="success">{prefsSavedMsg}</Alert>}

            {PREFERENCE_ITEMS.map((item) => (
              <label
                key={item.key}
                className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">{item.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{item.description}</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(preferences[item.key])}
                  onChange={(e) => {
                    setPrefsSavedMsg(null);
                    setPreferences((prev) => ({ ...prev, [item.key]: e.target.checked }));
                  }}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
              </label>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
