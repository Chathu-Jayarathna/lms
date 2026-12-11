import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { Modal, Button, Input, Alert, Badge, LoadingSpinner } from './ui';
import { History, PlusCircle } from 'lucide-react';

export interface CourseVersionRecord {
  id: string;
  courseId: string;
  versionNumber: number;
  title: string;
  summaryNote?: string | null;
  snapshotJson: string;
  createdById?: string | null;
  createdAt: string;
}

interface CourseVersionsModalProps {
  courseId: string | null;
  courseTitle: string;
  isOpen: boolean;
  onClose: () => void;
  onVersionCreated?: (newVersionNumber: number) => void;
}

export const CourseVersionsModal: React.FC<CourseVersionsModalProps> = ({
  courseId,
  courseTitle,
  isOpen,
  onClose,
  onVersionCreated,
}) => {
  const [versions, setVersions] = useState<CourseVersionRecord[]>([]);
  const [currentVersion, setCurrentVersion] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summaryNote, setSummaryNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadVersions = useCallback(async () => {
    if (!courseId || !isOpen) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{
        courseId: string;
        currentVersion: number;
        versions: CourseVersionRecord[];
      }>(`/api/v1/courses/${courseId}/versions`);
      setCurrentVersion(res?.currentVersion ?? 1);
      setVersions(Array.isArray(res?.versions) ? res.versions : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load course version history.');
    } finally {
      setLoading(false);
    }
  }, [courseId, isOpen]);

  useEffect(() => {
    void loadVersions();
  }, [loadVersions]);

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    setSaving(true);
    setError(null);
    try {
      const res = await api.post<{ version: CourseVersionRecord }>(
        `/api/v1/courses/${courseId}/versions`,
        summaryNote.trim() ? { summaryNote: summaryNote.trim() } : {}
      );
      setSummaryNote('');
      await loadVersions();
      if (onVersionCreated && res?.version?.versionNumber) {
        onVersionCreated(res.version.versionNumber);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create course version snapshot.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Version History: ${courseTitle || 'Course'}`}
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <span className="text-slate-600 font-medium flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-indigo-600" />
            Current Active Version
          </span>
          <Badge variant="info" size="sm">
            v{currentVersion}
          </Badge>
        </div>

        {error && (
          <Alert variant="danger" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        <form onSubmit={handleCreateSnapshot} className="space-y-2 border border-slate-200 rounded-xl p-3 bg-white">
          <Input
            label="Create New Snapshot"
            placeholder="Summary note (e.g. Updated assessments & rubric links)"
            value={summaryNote}
            onChange={(e) => setSummaryNote(e.target.value)}
            disabled={saving}
          />
          <div className="flex justify-end">
            <Button type="submit" size="xs" isLoading={saving} icon={<PlusCircle className="w-3.5 h-3.5" />}>
              Save Version Snapshot
            </Button>
          </div>
        </form>

        <div className="space-y-2 max-h-64 overflow-y-auto">
          {loading ? (
            <LoadingSpinner size="sm" message="Loading snapshots..." className="py-6" />
          ) : versions.length === 0 ? (
            <p className="text-slate-500 text-center py-6">
              No manual or approval snapshots recorded yet for this course.
            </p>
          ) : (
            versions.map((ver) => {
              let parsedMeta: { publicationStatus?: string; modulesCount?: number } = {};
              try {
                parsedMeta = JSON.parse(ver.snapshotJson);
              } catch {
                // ignore
              }
              return (
                <div
                  key={ver.id}
                  className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      v{ver.versionNumber} — {ver.title}
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {new Date(ver.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-600">
                    {ver.summaryNote || 'Snapshot saved'}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-0.5">
                    {parsedMeta.publicationStatus && (
                      <Badge variant="outline" size="sm">
                        {parsedMeta.publicationStatus}
                      </Badge>
                    )}
                    {typeof parsedMeta.modulesCount === 'number' && (
                      <span>{parsedMeta.modulesCount} module(s)</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-200">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};
