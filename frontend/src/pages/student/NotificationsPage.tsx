import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../../services/api';
import { NotificationItem } from '../../types/lms';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  Bell,
  CheckCircle,
  BookOpen,
  Award,
  AlertCircle,
  Clock,
  CheckCheck,
} from 'lucide-react';

export const NotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<any>('/api/v1/student/notifications');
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
    try {
      await api.patch(`/api/v1/student/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // non-fatal
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await api.post('/api/v1/student/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // non-fatal
    }
  };

  const filtered = notifications.filter((n) => (filter === 'UNREAD' ? !n.isRead : true));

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
                Student Alerts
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
              Stay updated on course milestones, assessment results, and instructor updates.
            </p>
          </div>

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

        {/* Filter Pills */}
        <div className="mt-6 pt-6 border-t border-slate-100 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              filter === 'ALL'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('UNREAD')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              filter === 'UNREAD'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      {/* Notifications List */}
      {filtered.length === 0 ? (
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
          {filtered.map((item) => (
            <div
              key={item.id}
              className={`p-5 flex items-start justify-between gap-4 transition-colors ${
                !item.isRead ? 'bg-sky-50/40' : 'bg-white'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                  {getTypeIcon(item.type)}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">
                      {item.title}
                    </h3>
                    <Badge variant="outline" size="sm" className="text-[10px] uppercase">
                      {item.type}
                    </Badge>
                    {!item.isRead && (
                      <span className="w-2 h-2 rounded-full bg-sky-600 inline-block" />
                    )}
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {item.content || item.message}
                  </p>

                  <span className="text-[11px] text-slate-400 flex items-center gap-1 mt-1">
                    <Clock className="w-3 h-3" />
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>

              {!item.isRead && (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => handleMarkAsRead(item.id)}
                  title="Mark as read"
                >
                  <CheckCircle className="w-4 h-4 text-slate-400 hover:text-sky-600" />
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
};
