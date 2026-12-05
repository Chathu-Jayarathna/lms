import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { CompetencyItem, CompetencyMappingItem } from '../../types/lms';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Alert } from '../ui/Alert';
import { LoadingSpinner } from '../ui/LoadingSpinner';
import { Award, Plus, Trash2 } from 'lucide-react';

export interface CompetencyMappingTarget {
  label: string;
  programmeId?: string;
  courseId?: string;
  moduleId?: string;
  lessonId?: string;
  assignmentId?: string;
  quizId?: string;
  rubricId?: string;
  rubricCriterionId?: string;
}

interface CompetencyMappingModalProps {
  target: CompetencyMappingTarget | null;
  onClose: () => void;
  onUpdated?: () => void;
}

export const CompetencyMappingModal: React.FC<CompetencyMappingModalProps> = ({
  target,
  onClose,
  onUpdated,
}) => {
  const [competencies, setCompetencies] = useState<CompetencyItem[]>([]);
  const [mappings, setMappings] = useState<CompetencyMappingItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!target) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (target.programmeId) params.set('programmeId', target.programmeId);
      if (target.courseId) params.set('courseId', target.courseId);
      if (target.moduleId) params.set('moduleId', target.moduleId);
      if (target.lessonId) params.set('lessonId', target.lessonId);
      if (target.assignmentId) params.set('assignmentId', target.assignmentId);
      if (target.quizId) params.set('quizId', target.quizId);
      if (target.rubricId) params.set('rubricId', target.rubricId);
      if (target.rubricCriterionId) params.set('rubricCriterionId', target.rubricCriterionId);

      const [compRes, mapRes] = await Promise.all([
        api.get<any>('/api/v1/competencies'),
        api.get<any>(`/api/v1/competencies/mappings?${params.toString()}`),
      ]);

      const compList: CompetencyItem[] = compRes?.competencies || compRes?.data?.competencies || [];
      const mapList: CompetencyMappingItem[] = mapRes?.mappings || mapRes?.data?.mappings || [];
      setCompetencies(Array.isArray(compList) ? compList : []);
      setMappings(Array.isArray(mapList) ? mapList : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load competency mappings.');
    } finally {
      setLoading(false);
    }
  }, [target]);

  useEffect(() => {
    if (target) {
      void loadData();
    }
  }, [target, loadData]);

  if (!target) return null;

  const mappingByCompetencyId = new Map(mappings.map((m) => [m.competencyId, m]));

  const handleToggle = async (comp: CompetencyItem) => {
    setSavingId(comp.id);
    setError(null);
    try {
      const existing = mappingByCompetencyId.get(comp.id);
      if (existing) {
        await api.delete(`/api/v1/competencies/mappings/${existing.id}`);
      } else {
        await api.post('/api/v1/competencies/mappings', {
          competencyId: comp.id,
          ...(target.programmeId ? { programmeId: target.programmeId } : {}),
          ...(target.courseId ? { courseId: target.courseId } : {}),
          ...(target.moduleId ? { moduleId: target.moduleId } : {}),
          ...(target.lessonId ? { lessonId: target.lessonId } : {}),
          ...(target.assignmentId ? { assignmentId: target.assignmentId } : {}),
          ...(target.quizId ? { quizId: target.quizId } : {}),
          ...(target.rubricId ? { rubricId: target.rubricId } : {}),
          ...(target.rubricCriterionId ? { rubricCriterionId: target.rubricCriterionId } : {}),
        });
      }
      await loadData();
      onUpdated?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update competency mapping.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={`Employability Competency Mapping — ${target.label}`}
      size="lg"
    >
      <div className="space-y-4 py-1 max-h-[70vh] overflow-y-auto pr-1">
        <p className="text-xs text-slate-600">
          Select employability competencies aligned with <strong>{target.label}</strong>. Mapped
          assessments and rubric criteria automatically generate verified competency evidence when
          evaluated.
        </p>

        {error && (
          <Alert variant="danger" title="Mapping Error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {loading ? (
          <LoadingSpinner size="md" message="Loading competency framework..." className="py-10" />
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white">
            {competencies.map((comp) => {
              const mapped = mappingByCompetencyId.get(comp.id);
              const isBusy = savingId === comp.id;

              return (
                <div
                  key={comp.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={mapped ? 'success' : 'default'} size="sm" className="font-mono text-[10px]">
                        {comp.code}
                      </Badge>
                      <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        {comp.name}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{comp.description}</p>
                    <p className="text-[11px] text-slate-400">
                      <strong>Criteria:</strong> {comp.assessmentCriteria}
                    </p>
                  </div>

                  <Button
                    type="button"
                    size="xs"
                    variant={mapped ? 'outline' : 'primary'}
                    isLoading={isBusy}
                    onClick={() => void handleToggle(comp)}
                    className={
                      mapped
                        ? 'border-rose-200 text-rose-700 hover:bg-rose-50 shrink-0'
                        : 'bg-sky-600 hover:bg-sky-500 shrink-0'
                    }
                  >
                    {mapped ? (
                      <>
                        <Trash2 className="w-3.5 h-3.5 mr-1" />
                        Remove
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        Map Competency
                      </>
                    )}
                  </Button>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
};
